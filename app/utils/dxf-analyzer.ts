import DxfParser from "dxf-parser";

interface Point2D {
  x: number;
  y: number;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
}

interface LayerInfo {
  ductLayers: string[];
  pipeLayers: string[];
}

interface DuctEntity {
  width: number;
  height: number;
  length: number;
  layer: string;
  text: string;
  textPosition: Point2D;
  lineCount: number;
}

interface AnalysisResult {
  ducts: DuctEntity[];
  pipes: any[]; // Define more specific type if needed
  layers: LayerInfo;
}

// Keywords from Python script
const DUCT_KEYWORDS = [
  "DUCT",
  "HVAC",
  "DT-HV",
  "VENTILATION",
  "VENT",
  "SUPPLY",
  "RETURN",
  "EXHAUST",
  "AIR",
];
const PIPE_KEYWORDS = [
  "PIPE",
  "CHW",
  "CHILLED",
  "FIRE",
  "WATER",
  "COPPER",
  "REFF",
  "PLUMB",
];

function detectLayers(layers: { [key: string]: any }): LayerInfo {
  const ductLayers: string[] = [];
  const pipeLayers: string[] = [];

  for (const layerName of Object.keys(layers)) {
    const upperName = layerName.toUpperCase();
    if (DUCT_KEYWORDS.some((k) => upperName.includes(k))) {
      ductLayers.push(layerName);
    } else if (PIPE_KEYWORDS.some((k) => upperName.includes(k))) {
      pipeLayers.push(layerName);
    }
  }

  return { ductLayers, pipeLayers };
}

function calculateDistance2D(p1: Point2D, p2: Point2D): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function extractDuctDimensions(
  text: string
): { width: number; height: number; unit: string } | null {
  // Clean up formatted text
  let cleanText = text.replace(/\\[A-Z]\d+\.?\d*;/g, "");
  cleanText = cleanText.replace(/[{}]/g, "");

  const patterns = [
    // Inches: 28"x10", 28" x 10"
    { regex: /(\d+\.?\d*)\s*"\s*[xX×]\s*(\d+\.?\d*)\s*"?/, unit: "inch" },
    // Millimeters: 700x250mm
    { regex: /(\d+\.?\d*)\s*[xX×]\s*(\d+\.?\d*)\s*mm/, unit: "mm" },
    // No unit (assume mm)
    { regex: /(\d+\.?\d*)\s*[xX×]\s*(\d+\.?\d*)/, unit: "mm" },
  ];

  for (const { regex, unit } of patterns) {
    const match = cleanText.match(regex);
    if (match) {
      return {
        width: parseFloat(match[1]),
        height: parseFloat(match[2]),
        unit,
      };
    }
  }

  return null;
}

export function analyzeDXF(dxfString: string): AnalysisResult {
  const parser = new DxfParser();
  let dxf;
  try {
    dxf = parser.parseSync(dxfString);
  } catch (err) {
    console.error("DXF Parse Error:", err);
    throw new Error("Failed to parse DXF content");
  }

  if (!dxf) {
    throw new Error("Empty DXF content");
  }

  const layers = dxf.tables.layer.layers;
  const { ductLayers, pipeLayers } = detectLayers(layers);

  const entities = dxf.entities;
  const textAnnotations: any[] = [];
  const lines: any[] = [];

  // 1. Extract Text and Lines
  for (const entity of entities) {
    if (!ductLayers.includes(entity.layer)) continue;

    if (entity.type === "TEXT" || entity.type === "MTEXT") {
      const textContent = (entity as any).text || (entity as any).string; // dxf-parser uses 'text' for MTEXT, 'string' might be used for TEXT? checking types is hard without proper definitions, assuming 'text' property usually exists or 'text' field in MTEXT
      // Actually dxf-parser: TEXT has .text, MTEXT has .text or .string depending on version/fork.
      // Let's assume .text based on common usage, fallback to checking.
      const content =
        (entity as any).text || (entity as any).string || (entity as any).value;

      if (content) {
        const dims = extractDuctDimensions(content);
        if (dims) {
          let { width, height, unit } = dims;
          if (unit === "inch") {
            width *= 25.4;
            height *= 25.4;
          }
          textAnnotations.push({
            text: content,
            position: {
              x: (entity as any).position.x,
              y: (entity as any).position.y,
            }, // TEXT/MTEXT usually have position or insertionPoint
            widthMm: width,
            heightMm: height,
            layer: entity.layer,
          });
        }
      }
    } else if (entity.type === "LINE") {
      lines.push({
        start: {
          x: (entity as any).vertices[0].x,
          y: (entity as any).vertices[0].y,
        },
        end: {
          x: (entity as any).vertices[1].x,
          y: (entity as any).vertices[1].y,
        },
        layer: entity.layer,
      });
    } else if (entity.type === "LWPOLYLINE" || entity.type === "POLYLINE") {
      // Explode polyline to lines for simple length calc
      const vertices = (entity as any).vertices;
      if (vertices && vertices.length > 1) {
        for (let i = 0; i < vertices.length - 1; i++) {
          lines.push({
            start: { x: vertices[i].x, y: vertices[i].y },
            end: { x: vertices[i + 1].x, y: vertices[i + 1].y },
            layer: entity.layer,
          });
        }
        if ((entity as any).shape || (entity as any).closed) {
          // Check closure
          lines.push({
            start: {
              x: vertices[vertices.length - 1].x,
              y: vertices[vertices.length - 1].y,
            },
            end: { x: vertices[0].x, y: vertices[0].y },
            layer: entity.layer,
          });
        }
      }
    }
  }

  // 2. Group Lines into Ducts
  const ductGroups: DuctEntity[] = [];
  const SEARCH_RADIUS = 5000; // mm

  for (const anno of textAnnotations) {
    const nearbyLines = lines.filter((line) => {
      const midX = (line.start.x + line.end.x) / 2;
      const midY = (line.start.y + line.end.y) / 2;
      const dist = calculateDistance2D({ x: midX, y: midY }, anno.position);
      return dist < SEARCH_RADIUS;
    });

    if (nearbyLines.length > 0) {
      let totalLength = 0;
      for (const line of nearbyLines) {
        totalLength += calculateDistance2D(line.start, line.end);
      }

      ductGroups.push({
        width: anno.widthMm,
        height: anno.heightMm,
        length: totalLength,
        layer: anno.layer,
        text: anno.text,
        textPosition: anno.position,
        lineCount: nearbyLines.length,
      });
    }
  }

  return {
    ducts: ductGroups,
    pipes: [], // Pipe logic can be added similarly if needed
    layers: { ductLayers, pipeLayers },
  };
}
