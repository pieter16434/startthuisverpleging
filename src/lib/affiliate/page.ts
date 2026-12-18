import { NextResponse } from 'next/server'

// Eenvoudige HTML-pagina in de huisstijl, voor bevestigen en uitschrijven.
export function affiliatePage(title: string, body: string, status = 200) {
  return new NextResponse(
    `<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${title} — startthuisverpleging</title>
<style>
body{margin:0;padding:40px 20px;background:#F1ECE0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;box-sizing:border-box;color:#3A3A33;}
.card{background:#FBF8F2;border-radius:14px;overflow:hidden;max-width:460px;width:100%;}
.hdr{background:#2A3D2E;padding:22px 28px;}
.hdr p{margin:0;font-family:Georgia,serif;font-size:19px;color:#fff;font-weight:700;}
.hdr span{color:#E8D08A;}
.body{padding:28px 28px 32px;}
h1{font-family:Georgia,serif;font-size:24px;font-weight:400;color:#1A1A17;margin:0 0 12px;line-height:1.25;}
p{font-size:15px;line-height:1.65;margin:0 0 18px;}
.btn{display:inline-block;background:#2A3D2E;color:#E8D08A;padding:12px 22px;border-radius:8px;font-size:14px;font-weight:700;text-decoration:none;border:none;cursor:pointer;font-family:inherit;}
.btn.ghost{background:transparent;color:#2A3D2E;border:1.5px solid #2A3D2E;}
</style></head>
<body><div class="card"><div class="hdr"><p>start<span>thuisverpleging</span></p></div><div class="body">${body}</div></div></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )
}
