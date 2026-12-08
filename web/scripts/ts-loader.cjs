/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const ts = require("typescript");

module.exports = function tsLoader(source) {
  if (typeof this.cacheable === "function") {
    this.cacheable();
  }
  const result = ts.transpileModule(source, {
    fileName: this.resourcePath,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      isolatedModules: true,
      sourceMap: false,
    },
    reportDiagnostics: false,
  });
  return result.outputText;
};
