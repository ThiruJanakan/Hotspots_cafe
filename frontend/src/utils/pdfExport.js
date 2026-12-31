let pdfToolsPromise = null;

/**
 * Dynamically load jsPDF and jspdf-autotable only when the user exports a PDF report.
 */
export async function loadPdfTools() {
  if (!pdfToolsPromise) {
    pdfToolsPromise = Promise.all([import('jspdf'), import('jspdf-autotable')]).then(
      ([{ jsPDF }, { default: autoTable }]) => ({ jsPDF, autoTable })
    );
  }
  return pdfToolsPromise;
}
