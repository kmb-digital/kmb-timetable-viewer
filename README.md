# KMB Timetable Viewer

Teacher timetable viewer for Kolej MARA Banting. The Timetable Unit keeps building the timetable in aSc; the coordinator uploads the aSc **Teachers** PDF (T1 and T2) on `admin.html`, the PDF is read in the browser (pdf.js) and published through Apps Script to a Google Sheet. Teachers open `index.html` for a day / week / month calendar that switches T1/T2 by date.

- `index.html` — teacher view (Teachers / Classes / Rooms, print, install)
- `admin.html` — import aSc PDFs, T1/T2 weeks, bell times, names, preview, publish
- `asc.js` — aSc PDF reader · `rot.js` — T1/T2 rotation · `view.js`, `kmb.css` — shared calendar UI
- `apps-script/Code.gs` — backend · `PANDUAN.md` — setup guide (Malay)

Developed by the Digitalisation in Teaching & Learning Unit, KMB.
