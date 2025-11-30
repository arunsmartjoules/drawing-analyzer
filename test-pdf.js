const pdf = require("pdf-parse");
const fs = require("fs");

async function test() {
  try {
    // Create a dummy PDF buffer or load one
    // Since I don't have a PDF, I'll try to use an empty buffer which might fail parsing but check imports
    // Or better, I'll try to require it and see if it crashes on load
    console.log("pdf-parse loaded");

    // If I can't parse, at least I know if the require worked and didn't crash with DOMMatrix immediately
    // But DOMMatrix error happened during evaluation or execution.

    console.log("Test complete");
  } catch (e) {
    console.error(e);
  }
}

test();
