import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
// Polyfill for DOMMatrix which is missing in Node.js environment but required by pdf-parse dependencies
if (typeof global.DOMMatrix === "undefined") {
  (global as any).DOMMatrix = class DOMMatrix {
    constructor() {
      // Minimal implementation
    }
  };
}

const pdfParse = require("pdf-parse");
import OpenAI from "openai";
import { analyzeDXF } from "../../utils/dxf-analyzer";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "dummy",
});

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let extractedText = "";

    if (file.name.toLowerCase().endsWith(".pdf")) {
      try {
        const data = await pdfParse(buffer);
        extractedText = data.text;
      } catch (e) {
        console.error("PDF Parse Error:", e);
        return NextResponse.json(
          { error: "Failed to parse PDF" },
          { status: 500 }
        );
      }
    } else if (
      file.name.toLowerCase().endsWith(".dxf") ||
      file.name.toLowerCase().endsWith(".dwg")
    ) {
      // For DXF, we treat it as text.
      // DWG is binary, but we'll try to read it as text for now as a fallback,
      // though it likely won't work well without a specific converter.
      // Ideally, we should warn the user about DWG limitations.
      extractedText = buffer.toString("utf-8");

      // Truncate if too large to avoid token limits (simple safeguard)
      if (extractedText.length > 100000) {
        extractedText = extractedText.substring(0, 100000) + "...[TRUNCATED]";
      }
    } else {
      return NextResponse.json(
        { error: "Unsupported file type" },
        { status: 400 }
      );
    }

    console.log("--- Extracted Text Start ---");
    console.log(extractedText.substring(0, 500) + "..."); // Log first 500 chars
    console.log("--- Extracted Text End ---");

    let excelData: any[] = [];

    /*
    // SCRIPT ANALYSIS COMMENTED OUT
    if (file.name.toLowerCase().endsWith(".dxf")) {
      try {
        const dxfContent = buffer.toString("utf-8");
        const analysisResult = analyzeDXF(dxfContent);

        console.log("--- DXF Analysis Result ---");
        console.log(JSON.stringify(analysisResult, null, 2));

        // Aggregate Ducts
        const aggregatedDucts: {
          [key: string]: {
            count: number;
            length: number;
            layer: string;
            text: string;
            width: number;
            height: number;
          };
        } = {};

        analysisResult.ducts.forEach((d) => {
          const key = `${d.layer}|${d.text}`;
          if (!aggregatedDucts[key]) {
            aggregatedDucts[key] = {
              count: 0,
              length: 0,
              layer: d.layer,
              text: d.text,
              width: d.width,
              height: d.height,
            };
          }
          aggregatedDucts[key].count += 1;
          aggregatedDucts[key].length += d.length;
        });

        excelData = [
          ...Object.values(aggregatedDucts).map((d) => ({
            Category: "Duct Layer",
            "Layer Name": d.layer,
            Dimensions: `${d.width}x${d.height}`,
            Quantity: d.count,
            "Total Length": d.length.toFixed(2),
            Text: d.text,
          })),
          ...analysisResult.layers.ductLayers.map((l) => ({
            Category: "Detected Duct Layer",
            "Layer Name": l,
            Dimensions: "-",
            Quantity: "-",
            "Total Length": "-",
            Text: "-",
          })),
          ...analysisResult.layers.pipeLayers.map((l) => ({
            Category: "Detected Pipe Layer",
            "Layer Name": l,
            Dimensions: "-",
            Quantity: "-",
            "Total Length": "-",
            Text: "-",
          })),
        ];
      } catch (error) {
        console.error("DXF Analysis Error:", error);
        return NextResponse.json(
          { error: "Failed to analyze DXF" },
          { status: 500 }
        );
      }
    } else
    */
    if (file.name.toLowerCase().endsWith(".pdf")) {
      // ... PDF logic (keep existing or disable if user wants only DXF script logic for everything? User said "Convert this python code js... This script can also extract the info of the file". Python script is DXF only. I will keep PDF as is for now but maybe comment out OpenAI part there too or just let it fail/mock if I remove OpenAI key check?)
      // The user said "Comment the AI function part for now".
      // So I will comment out the OpenAI part below and only return what I have.

      // For PDF, we don't have the script logic yet (script is DXF specific).
      // I'll just leave PDF text extraction but skip AI analysis.

      try {
        const data = await pdfParse(buffer);
        extractedText = data.text; // Populate extractedText for potential future use, though not used by AI now.
      } catch (e) {
        console.error("PDF Parse Error:", e);
        return NextResponse.json(
          { error: "Failed to parse PDF" },
          { status: 500 }
        );
      }
    }

    // AI ANALYSIS RESTORED
    // 2. Send to OpenAI for Analysis
    if (!process.env.OPENAI_API_KEY) {
      console.warn("OPENAI_API_KEY is missing. Returning mock data.");
      // Fallback to mock data if no key is present (for testing/demo)
    }

    const prompt = `
      Analyze the following text extracted from a technical drawing (DXF/PDF).
      Your goal is to identify "Duct Layers" and "Pipe Layers" based on specific keywords.
      
      Keywords for Duct Category: "DUCT", "SUPPLY", "RETURN", "Exhaust"
      Keywords for Pipe Category: "PIPE"
      
      Return a JSON object with two arrays: "duct_layers" and "pipe_layers".
      Each item in the array should be an object with:
      - "layer_name": The name of the layer or text line found.
      - "category": "DUCT" or "PIPE"
      - "Units": "UOM if found. If not skip this field"
      - "keyword_matched": The keyword that triggered the match.
      - "quantity": The number of times this item appears (count). If not explicitly stated, infer from context or default to 1.
      - "Length": "Length if found. If not skip this field"
      - "Width": "Width if found. If not skip this field"
      - "Height": "Height if found. If not skip this field"
      - "Area": "(((Width * Height) * 2)* Length)/1000000 if found. If not skip this field"

      Length is in meters
      Width is in meters
      Height is in meters
      
      If the text is messy, try your best to find lines containing these keywords.
      
      Text content (truncated):
      ${extractedText.substring(0, 100000)} 
    `;

    console.log("--- Sending Prompt to OpenAI ---");

    const completion = await openai.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            "You are an expert in analyzing technical architectural and engineering drawings.",
        },
        { role: "user", content: prompt },
      ],
      model: "gpt-5-mini-2025-08-07",
      response_format: { type: "json_object" },
    });

    const rawContent = completion.choices[0].message.content;
    console.log("--- OpenAI Raw Response ---");
    console.log(rawContent);
    console.log("---------------------------");

    const result = JSON.parse(rawContent || "{}");

    // 3. Format Data for Excel
    excelData = [
      ...result.duct_layers.map((item: any) => ({
        Category: "Duct Layer",
        "Layer Name": item.layer_name,
        "Keyword Matched": item.keyword_matched,
        Quantity: item.quantity || 1,
        Units: item.Units || "-",
      })),
      ...result.pipe_layers.map((item: any) => ({
        Category: "Pipe Layer",
        "Layer Name": item.layer_name,
        "Keyword Matched": item.keyword_matched,
        Quantity: item.quantity || 1,
        Units: item.Units || "-",
      })),
    ];

    if (excelData.length === 0) {
      excelData.push({
        Category: "Info",
        "Layer Name":
          "No data found or file type not supported for script analysis",
        Dimensions: "-",
        Quantity: "-",
        "Total Length": "-",
        Text: "-",
      });
    }

    console.log("--- Final Excel Data ---");
    console.log(JSON.stringify(excelData, null, 2));
    console.log("------------------------");

    return generateExcelResponse(excelData);
  } catch (error) {
    console.error("Error processing file:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

function generateExcelResponse(data: any[]) {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Analysis Result");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="analysis_result.xlsx"',
    },
  });
}
