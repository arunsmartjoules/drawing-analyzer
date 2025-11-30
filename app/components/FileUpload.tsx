"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  FileText,
  CheckCircle,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  isAnalyzing?: boolean;
}

export default function FileUpload({
  onFileSelect,
  isAnalyzing = false,
}: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const validateFile = (file: File) => {
    // Accept PDF, DXF, and DWG
    // Note: MIME types for DXF/DWG can be inconsistent across browsers/OS
    const validExtensions = [".pdf", ".dxf", ".dwg"];
    const fileExtension = "." + file.name.split(".").pop()?.toLowerCase();

    const isValidType =
      file.type === "application/pdf" ||
      validExtensions.includes(fileExtension);

    if (!isValidType) {
      setError("Please upload an AutoCAD export (.dxf, .dwg) or PDF.");
      return false;
    }
    setError(null);
    return true;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (validateFile(droppedFile)) {
        setFile(droppedFile);

        onFileSelect(droppedFile);
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (validateFile(selectedFile)) {
        setFile(selectedFile);

        onFileSelect(selectedFile);
      }
    }
  };

  const onButtonClick = () => {
    inputRef.current?.click();
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      <motion.div
        className={cn(
          "relative group cursor-pointer rounded-3xl border-2 border-dashed transition-all duration-300 ease-in-out p-10 text-center overflow-hidden",
          dragActive
            ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
            : "border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-600 bg-white dark:bg-zinc-900",
          isAnalyzing && "pointer-events-none opacity-80"
        )}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={onButtonClick}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <input
          ref={inputRef}
          className="hidden"
          type="file"
          accept=".pdf,.dxf,.dwg,application/pdf"
          onChange={handleChange}
        />

        <div className="flex flex-col items-center justify-center gap-4 relative z-10">
          <AnimatePresence mode="wait">
            {!file ? (
              <motion.div
                key="upload-prompt"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="flex flex-col items-center gap-4"
              >
                <div className="p-5 rounded-full bg-zinc-100 dark:bg-zinc-800 shadow-sm group-hover:shadow-md transition-shadow">
                  <Upload className="w-10 h-10 text-zinc-500 dark:text-zinc-400" />
                </div>
                <div className="space-y-1">
                  <p className="text-lg font-semibold text-zinc-700 dark:text-zinc-200">
                    Click to upload or drag and drop
                  </p>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    AutoCAD Exports (.dxf, .dwg) or PDF
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="file-selected"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="flex flex-col items-center gap-4"
              >
                <div className="p-5 rounded-full bg-green-100 dark:bg-green-900/30 shadow-sm">
                  <FileText className="w-10 h-10 text-green-600 dark:text-green-400" />
                </div>
                <div className="space-y-1">
                  <p className="text-lg font-semibold text-zinc-700 dark:text-zinc-200">
                    {file.name}
                  </p>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                {!isAnalyzing && (
                  <p className="text-xs text-blue-500 font-medium mt-2">
                    Click to change file
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Background Gradient Animation */}
        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-transparent to-zinc-100/50 dark:to-zinc-800/50 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
      </motion.div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4" />
          {error}
        </motion.div>
      )}
    </div>
  );
}
