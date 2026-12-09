// Load the PDF runtime with the app, not on the first export click.
// An open tab must not depend on a hashed lazy chunk removed by a later publish.
import jsPDF from "jspdf";
import html2canvas from "html2canvas-pro";

export { jsPDF, html2canvas };
