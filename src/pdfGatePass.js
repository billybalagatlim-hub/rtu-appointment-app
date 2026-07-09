const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const { formatDateLong } = require('./dateUtils');

const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images');

function getImageDataUrl(fileName) {
  const filePath = path.join(IMAGES_DIR, fileName);
  if (!fs.existsSync(filePath)) return '';
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const mimeMap = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml' };
  const contentType = mimeMap[ext] || 'application/octet-stream';
  const base64 = fs.readFileSync(filePath).toString('base64');
  return `data:${contentType};base64,${base64}`;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getOneLineFontSize(text, baseSize, minSize, maxChars) {
  const length = String(text || '').length;
  if (length <= maxChars) return baseSize;
  const reduced = Math.floor(baseSize * (maxChars / length));
  return Math.max(minSize, reduced);
}

function buildHtml(formData, requestedDocs, queueNumber, verificationCode) {
  const formattedDate = formatDateLong(formData.appointmentDate);
  const middleInitial = formData.middleName
    ? `${String(formData.middleName).trim().charAt(0).toUpperCase()}.`
    : '';
  const name = `${formData.lastName || ''}, ${formData.firstName || ''} ${middleInitial}`
    .replace(/\s+/g, ' ')
    .trim();
  const purpose = String(requestedDocs || '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item)
    .join(', ');
  const department = String(formData.department || '').trim();
  const major = String(formData.Major || '').trim();
  const appointmentSlot = String(formData.appointmentSlot || '').trim();

  const nameFont = getOneLineFontSize(name, 20, 12, 62);
  const departmentFont = getOneLineFontSize(department, 18, 10, 70);
  const majorFont = getOneLineFontSize(major, 18, 9, 78);
  const purposeFont = getOneLineFontSize(purpose, 18, 8, 78);
  const codeFont = getOneLineFontSize(verificationCode, 23, 14, 21);

  const leftLogo = getImageDataUrl('left-logo.png') || getImageDataUrl('left-logo.svg');
  const rightLogo = getImageDataUrl('right-logo.png') || getImageDataUrl('right-logo.svg');

  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
@page { size: 8.5in 11in; margin: 0; }
html, body {
  width: 8.5in; height: 11in; margin: 0; padding: 0;
  background: #ffffff; color: #0b0b0b; font-family: Arial, Helvetica, sans-serif;
}
.page { position: relative; width: 8.5in; height: 11in; box-sizing: border-box; overflow: hidden; background: #ffffff; }
.header { position: absolute; top: 0.70in; left: 0.50in; right: 0.50in; height: 1.05in; }
.logo-left, .logo-right { position: absolute; top: 0.02in; width: 0.86in; height: 0.86in; object-fit: contain; }
.logo-left { left: 0; }
.logo-right { right: 0; }
.title-block { position: absolute; left: 1.08in; right: 1.08in; top: 0; text-align: center; white-space: nowrap; overflow: hidden; }
.university { font-size: 29px; line-height: 1.05; font-weight: 900; letter-spacing: -0.8px; white-space: nowrap; }
.unit { margin-top: 9px; font-size: 25px; line-height: 1.05; font-weight: 900; white-space: nowrap; }
.info-block { position: absolute; top: 2.20in; left: 0.85in; right: 0.85in; width: auto; text-align: center; }
.field { margin-bottom: 0.36in; }
.label { margin: 0 0 0.09in 0; font-size: 22px; line-height: 1.05; font-weight: 400; letter-spacing: 0.7px; white-space: nowrap; }
.value { margin: 0 auto; max-width: 6.70in; font-size: 19px; line-height: 1.08; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: clip; text-align: center; }
.dept-major .value:first-of-type { margin-bottom: 0.05in; }
.queue-box { position: absolute; top: 7.88in; left: 2.43in; width: 3.64in; height: 1.82in; border: 3px dashed #0b0b0b; box-sizing: border-box; text-align: center; overflow: hidden; }
.queue-number { margin-top: 0.30in; font-size: 78px; line-height: 0.88; font-weight: 900; letter-spacing: -2px; white-space: nowrap; }
.verification-code { margin-top: 0.22in; font-size: 22px; line-height: 1; font-weight: 400; letter-spacing: 4px; white-space: nowrap; overflow: hidden; }
.footer-line { position: absolute; left: 0.54in; right: 0.54in; bottom: 0.96in; height: 2px; background: #0b0b0b; }
.footer-note { position: absolute; left: 0.45in; right: 0.45in; bottom: 0.48in; text-align: center; font-size: 17px; line-height: 1.1; font-weight: 900; font-style: italic; white-space: nowrap; overflow: hidden; }
</style>
</head>
<body>
<div class="page">
  <div class="header">
    ${leftLogo ? `<img src="${leftLogo}" class="logo-left">` : ''}
    <div class="title-block">
      <div class="university">RIZAL TECHNOLOGICAL UNIVERSITY</div>
      <div class="unit">Student Records and Admission Unit</div>
    </div>
    ${rightLogo ? `<img src="${rightLogo}" class="logo-right">` : ''}
  </div>
  <div class="info-block">
    <div class="field">
      <div class="label">NAME:</div>
      <div class="value" style="font-size:${nameFont}px;">${escapeHtml(name)}</div>
    </div>
    <div class="field dept-major">
      <div class="label">DEPARTMENT &amp; MAJOR:</div>
      <div class="value" style="font-size:${departmentFont}px;">${escapeHtml(department)}</div>
      <div class="value" style="font-size:${majorFont}px;">${escapeHtml(major)}</div>
    </div>
    <div class="field">
      <div class="label">APPOINTMENT DATE:</div>
      <div class="value">${escapeHtml(formattedDate)}</div>
    </div>
    <div class="field">
      <div class="label">APPOINTMENT TIME:</div>
      <div class="value">${escapeHtml(appointmentSlot)}</div>
    </div>
    <div class="field" style="margin-bottom:0;">
      <div class="label">PURPOSE:</div>
      <div class="value" style="font-size:${purposeFont}px;">${escapeHtml(purpose || 'Requested Document')}</div>
    </div>
  </div>
  <div class="queue-box">
    <div class="queue-number">${escapeHtml(queueNumber || 'X-000')}</div>
    <div class="verification-code" style="font-size:${codeFont}px;">${escapeHtml(verificationCode || 'MDY-000-FLM-MD')}</div>
  </div>
  <div class="footer-line"></div>
  <div class="footer-note">Present this gate pass slip upon arrival and bring a valid identification card.</div>
</div>
</body>
</html>
`;
}

// Common install locations for Chrome/Chromium/Edge across macOS, Windows,
// and Linux. Used as a fallback so the app finds a browser automatically
// even if PUPPETEER_EXECUTABLE_PATH isn't set in .env.
const COMMON_BROWSER_PATHS = [
  // macOS
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  // Windows
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  // Linux
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium'
];

function findSystemChrome() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    if (fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
      return process.env.PUPPETEER_EXECUTABLE_PATH;
    }
    console.warn(
      `[pdf] PUPPETEER_EXECUTABLE_PATH is set to "${process.env.PUPPETEER_EXECUTABLE_PATH}" but no file exists there. ` +
        'Falling back to auto-detection.'
    );
  }
  for (const candidate of COMMON_BROWSER_PATHS) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

let browserPromise = null;
function getBrowser() {
  if (!browserPromise) {
    const launchOptions = {
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    };
    const systemChrome = findSystemChrome();
    if (systemChrome) {
      launchOptions.executablePath = systemChrome;
      console.log(`[pdf] Using browser at: ${systemChrome}`);
    }
    // If no system Chrome was found, fall through to Puppeteer's own
    // bundled Chromium (if it was downloaded during npm install).
    browserPromise = puppeteer.launch(launchOptions).catch((err) => {
      browserPromise = null; // allow retrying on the next request
      const hint = systemChrome
        ? `Tried launching the browser at "${systemChrome}" but it failed.`
        : 'No system Chrome/Edge/Chromium was found in common install locations, ' +
          "and Puppeteer's own bundled Chromium isn't available either " +
          '(likely skipped during npm install).';
      throw new Error(
        `${hint} Fix: install Google Chrome normally, or set PUPPETEER_EXECUTABLE_PATH in .env ` +
          `to the exact path of a Chrome/Chromium/Edge executable on this machine. Original error: ${err.message}`
      );
    });
  }
  return browserPromise;
}

async function generateGatePassPdf(formData, requestedDocs, queueNumber, verificationCode) {
  const html = buildHtml(formData, requestedDocs, queueNumber, verificationCode);
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdfBuffer = await page.pdf({
      width: '8.5in',
      height: '11in',
      printBackground: true,
      margin: { top: 0, bottom: 0, left: 0, right: 0 }
    });
    return {
      buffer: pdfBuffer,
      filename: `Gate_Pass_${verificationCode}.pdf`
    };
  } finally {
    await page.close();
  }
}

async function closeBrowser() {
  if (browserPromise) {
    const browser = await browserPromise;
    await browser.close();
    browserPromise = null;
  }
}

module.exports = { generateGatePassPdf, closeBrowser };
