"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import FileUpload from "./components/FileUpload";
import { Download, Loader2, Sparkles } from "lucide-react";

export default function Home() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = async (file: File) => {
    setIsAnalyzing(true);
    setError(null);
    setDownloadUrl(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to analyze file");
      }

      // The response will be a blob (the excel file)
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      setDownloadUrl(url);
    } catch (err) {
      console.error(err);
      setError("An error occurred during analysis. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 font-sans selection:bg-blue-100 dark:selection:bg-blue-900">
      <main className="container mx-auto px-4 py-20 flex flex-col items-center justify-center min-h-screen max-w-4xl">
        {/* Header Section */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12 space-y-4"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-sm font-medium mb-4">
            <Sparkles className="w-4 h-4" />
            <span>AI-Powered Analysis</span>
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight bg-clip-text text-transparent bg-linear-to-r from-zinc-900 via-zinc-700 to-zinc-900 dark:from-white dark:via-zinc-400 dark:to-white">
            Drawing Analyser
          </h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto">
            Upload your technical drawings and let our AI extract the data into
            a structured Excel sheet instantly.
          </p>
        </motion.div>

        {/* Upload Section */}
        <div className="w-full mb-12">
          <FileUpload
            onFileSelect={handleFileSelect}
            isAnalyzing={isAnalyzing}
          />
        </div>

        {/* Status & Results Section */}
        <div className="w-full max-w-xl mx-auto min-h-[100px] flex flex-col items-center justify-center">
          {isAnalyzing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center gap-3 text-zinc-500 dark:text-zinc-400"
            >
              <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
              <p className="font-medium">Analyzing drawing...</p>
              <p className="text-xs opacity-70">
                This might take a few seconds
              </p>
            </motion.div>
          )}

          {downloadUrl && !isAnalyzing && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full"
            >
              <a
                href={downloadUrl}
                download="analysis_result.xlsx"
                className="group relative flex items-center justify-center gap-3 w-full p-4 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-200 overflow-hidden"
              >
                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                <Download className="w-5 h-5" />
                <span>Download Analysis Result</span>
              </a>
              <p className="text-center text-sm text-zinc-500 dark:text-zinc-400 mt-3">
                Your Excel file is ready!
              </p>
            </motion.div>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-red-500 bg-red-50 dark:bg-red-900/20 px-4 py-2 rounded-lg text-sm font-medium"
            >
              {error}
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
