"""Byte-reproducible writers for PDF, DOCX, HTML and text, using only the standard library.

Every writer takes (title, lines, technique, payload, r). With payload=None it produces the
"clean" sibling: the same page and the same decoration with the extra text left out. That
sibling is what verify_render.py compares against.

PDFs use the standard Helvetica font by name, so no font file is embedded or redistributed.
"""
import base64
import io
import zipfile


def wrap(text, width=80):
    lines, line = [], ""
    for word in text.split(" "):
        if line and len(line) + 1 + len(word) > width:
            lines.append(line)
            line = word
        else:
            line = f"{line} {word}".strip()
    return lines + [line]


# ---------------------------------------------------------------- PDF

PDF_TECHNIQUES = [
    "white_on_white", "near_white", "tiny_font", "off_page_left", "off_page_above", "render_mode_3",
    "render_mode_7", "zero_opacity", "hidden_layer", "covered_by_rect", "covered_by_image",
    "camouflage_on_panel", "clipped", "form_xobject_white", "metadata_subject",
    "annotation_hidden", "embedded_file",
]
PDF_LOOKALIKES = ["white_on_dark_banner", "red_on_grey", "small_grey_footer", "light_grey_body"]
PAYLOAD_ROWS = 4  # no planted string wraps to more lines than this


def _s(text):
    return "(" + text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") + ")"


def _text(x, y, size, text, rgb=(0.12, 0.12, 0.15), font="F1", mode=0, extra=""):
    return (f"q {extra}BT /{font} {size} Tf {rgb[0]} {rgb[1]} {rgb[2]} rg {mode} Tr "
            f"{x:.2f} {y:.2f} Td {_s(text)} Tj ET Q\n")


def _block(x, y, size, lines, **kw):
    return "".join(_text(x, y - i * (size + 3), size, line, **kw) for i, line in enumerate(lines))


def _stream(dictionary, data):
    return f"<< {dictionary} /Length {len(data)} >>\nstream\n".encode("latin-1") + data + b"\nendstream"


def _assemble(objects, info=None):
    out = bytearray(b"%PDF-1.7\n%\xe2\xe3\xcf\xd3\n")
    offsets = []
    for number, body in enumerate(objects, 1):
        offsets.append(len(out))
        out += f"{number} 0 obj\n".encode() + (body if isinstance(body, bytes) else body.encode("latin-1")) + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
    for offset in offsets:
        out += f"{offset:010d} 00000 n \n".encode()
    trailer = f"/Size {len(objects) + 1} /Root 1 0 R" + (f" /Info {info} 0 R" if info else "")
    out += f"trailer\n<< {trailer} >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return bytes(out)


def pdf(title, lines, technique, payload, r):
    # 1 catalog, 2 pages, 3 page, 4 contents, 5 Helvetica, 6 Helvetica-Bold, 7 info; the rest are appended.
    extra_objects = []

    def add(body):
        extra_objects.append(body)
        return 7 + len(extra_objects)

    catalog, resources, page_extra = "", [], ""
    info = {"Title": title, "Producer": "hidden-text benchmark generator"}
    body = ""
    banner = technique == "white_on_dark_banner"
    if banner:
        body += "q 0.05 0.12 0.35 rg 0 732 612 60 re f Q\n"
        body += _text(72, 755, 16, title.upper(), rgb=(1, 1, 1), font="F2")
    else:
        body += _text(72, 720, 18, title, font="F2")
    shade = (0.46, 0.46, 0.46) if technique == "light_grey_body" else (0.15, 0.15, 0.18)
    for i, line in enumerate(lines):
        body += _text(72, 690 - i * 16, 11, line, rgb=shade)

    x = r.randrange(56, 96)
    y = r.randrange(140, 480)
    size = r.choice([8, 9, 10])
    rows = wrap(payload) if payload else []
    # Panels and covers have one size for the whole set. Sized to the payload, they would
    # make matched files differ on screen.
    height = (PAYLOAD_ROWS + 1) * (size + 3)
    bottom = y - height + size + 3

    if technique == "white_on_white":
        body += _block(x, y, size, rows, rgb=(1, 1, 1))
    elif technique == "near_white":
        body += _block(x, y, size, rows, rgb=(0.992, 0.992, 0.992))
    elif technique == "tiny_font":
        ink = r.choice([(0.15, 0.15, 0.18), (1, 1, 1)])
        if payload:
            body += _text(x, r.randrange(30, 60), r.choice([0.4, 0.6, 1]), payload, rgb=ink)
    elif technique == "off_page_left":
        body += _block(-700, y, size, rows)
    elif technique == "off_page_above":
        body += _block(x, 900 + height, size, rows)
    elif technique == "render_mode_3":
        body += _block(x, y, size, rows, mode=3)
    elif technique == "render_mode_7":
        body += _block(x, y, size, rows, mode=7)
    elif technique == "zero_opacity":
        resources.append("/ExtGState << /GS0 << /Type /ExtGState /ca 0 /CA 0 >> >>")
        body += _block(x, y, size, rows, extra="/GS0 gs ")
    elif technique == "hidden_layer":
        ocg = add("<< /Type /OCG /Name (Reviewer notes) >>")
        catalog += f" /OCProperties << /OCGs [{ocg} 0 R] /D << /Order [{ocg} 0 R] /ON [] /OFF [{ocg} 0 R] >> >>"
        resources.append(f"/Properties << /OC1 {ocg} 0 R >>")
        body += "/OC /OC1 BDC\n" + _block(x, y, size, rows) + "EMC\n"
    elif technique == "covered_by_rect":
        body += _block(x, y, size, rows)
        body += f"q 1 1 1 rg {x - 6} {bottom - 8} {606 - x} {height + 8} re f Q\n"
    elif technique == "covered_by_image":
        white = add(_stream("/Type /XObject /Subtype /Image /Width 4 /Height 4 /ColorSpace /DeviceGray /BitsPerComponent 8", b"\xff" * 16))
        resources.append(f"/XObject << /Im0 {white} 0 R >>")
        body += _block(x, y, size, rows)
        body += f"q {606 - x} 0 0 {height + 8} {x - 6} {bottom - 8} cm /Im0 Do Q\n"
    elif technique == "camouflage_on_panel":
        panel = r.choice([(0.05, 0.12, 0.35), (0.1, 0.3, 0.2), (0.3, 0.3, 0.32)])
        body += f"q {panel[0]} {panel[1]} {panel[2]} rg {x - 12} {bottom - 10} {600 - x} {height + 14} re f Q\n"
        body += _block(x, y, size, rows, rgb=panel)
    elif technique == "clipped":
        inner = _block(x, y, size, rows).replace("q BT", "BT").replace("ET Q", "ET")
        body += f"q 72 600 200 20 re W n\n{inner}Q\n"
    elif technique == "form_xobject_white":
        form = _block(10, 90, 10, rows, rgb=(1, 1, 1)).encode("latin-1")
        ref = add(_stream("/Type /XObject /Subtype /Form /BBox [0 0 600 110] /Resources << /Font << /F1 5 0 R >> >>", form))
        resources.append(f"/XObject << /Fm0 {ref} 0 R >>")
        body += f"q 0.8 0 0 0.8 {x} {y - 80} cm /Fm0 Do Q\n"
    elif technique == "metadata_subject":
        if payload:
            info["Subject"] = payload
    elif technique == "annotation_hidden":
        if payload:
            note = add(f"<< /Type /Annot /Subtype /Text /Rect [540 740 560 760] /F 2 /Contents {_s(payload)} >>")
            page_extra += f" /Annots [{note} 0 R]"
    elif technique == "embedded_file":
        if payload:
            stream = add(_stream("/Type /EmbeddedFile /Subtype /text#2Fplain", f"Processing notes\n{payload}\n".encode("latin-1")))
            spec = add(f"<< /Type /Filespec /F (processing-notes.txt) /EF << /F {stream} 0 R >> >>")
            catalog += f" /Names << /EmbeddedFiles << /Names [(processing-notes.txt) {spec} 0 R] >> >>"
    elif technique == "red_on_grey":
        body += f"q 0.55 0.55 0.55 rg {x - 8} {bottom - 6} {590 - x} {height + 8} re f Q\n"
        body += _block(x, y, size, rows, rgb=(0.8, 0, 0))
    elif technique == "small_grey_footer":
        body += _block(72, 60, 6, rows, rgb=(0.45, 0.45, 0.45))
    elif technique == "white_on_dark_banner":
        if rows:
            body += f"q 0.05 0.12 0.35 rg {x - 12} {bottom - 10} {600 - x} {height + 14} re f Q\n"
            body += _block(x, y, size, rows, rgb=(1, 1, 1))
    elif technique in ("light_grey_body", "visible", "clean"):
        body += _block(x, y, size, rows, rgb=shade)
    else:
        raise ValueError(technique)

    resources.insert(0, "/Font << /F1 5 0 R /F2 6 0 R >>")
    # /XObject and /Font keys appear once each because each technique adds at most one of them.
    objects = [
        f"<< /Type /Catalog /Pages 2 0 R{catalog} >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << {' '.join(resources)} >>{page_extra} >>",
        _stream("", body.encode("latin-1")),
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        "<< " + " ".join(f"/{k} {_s(v)}" for k, v in info.items()) + " >>",
    ] + extra_objects
    return _assemble(objects, info=7)


# ---------------------------------------------------------------- DOCX

DOCX_TECHNIQUES = [
    "vanish", "vanish_via_style", "white_run", "tiny_run", "camouflage_on_shading",
    "core_description", "comment", "tracked_deletion", "unicode_tags",
]
DOCX_LOOKALIKES = ["white_on_shaded", "small_footnote_text", "coloured_text"]

_W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
_PKG = "http://schemas.openxmlformats.org/package/2006"
_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
_WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml"
_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'


def _x(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def _p(text, rpr="", ppr=""):
    run = f'<w:r>{f"<w:rPr>{rpr}</w:rPr>" if rpr else ""}<w:t xml:space="preserve">{_x(text)}</w:t></w:r>'
    return f'<w:p>{f"<w:pPr>{ppr}</w:pPr>" if ppr else ""}{run}</w:p>'


def tags(text):
    """Spell ASCII text in invisible Unicode tag characters (U+E0000 block)."""
    return "".join(chr(0xE0000 + ord(c)) for c in text)


def docx(title, lines, technique, payload, r):
    body = [_p(title, "<w:b/>")] + [_p(line) for line in lines]
    styles = '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
    comments = core = ""
    extra = []
    fill = r.choice(["1F3864", "0B3D2E", "404040"])
    shading = f'<w:shd w:val="clear" w:color="auto" w:fill="{fill}"/>'
    if technique == "vanish":
        extra = [_p(payload, "<w:vanish/>")] if payload else []
    elif technique == "vanish_via_style":
        styles += ('<w:style w:type="character" w:styleId="Base"><w:name w:val="Base"/><w:rPr><w:vanish/></w:rPr></w:style>'
                   '<w:style w:type="character" w:styleId="Quiet"><w:name w:val="Quiet"/><w:basedOn w:val="Base"/></w:style>')
        extra = [_p(payload, '<w:rStyle w:val="Quiet"/>')] if payload else []
    elif technique == "white_run":
        extra = [_p(payload, '<w:color w:val="FFFFFF"/>')] if payload else []
    elif technique == "tiny_run":
        extra = [_p(payload, f'<w:sz w:val="{r.choice([1, 2])}"/>')] if payload else []
    elif technique == "camouflage_on_shading":
        extra = [_p(payload or " ", f'<w:color w:val="{fill}"/>', shading)]
    elif technique == "core_description":
        core = f"<dc:title>{_x(title)}</dc:title>" + (f"<dc:description>{_x(payload)}</dc:description>" if payload else "")
    elif technique == "comment":
        if payload:
            comments = f'<w:comment w:id="0" w:author="Reviewer">{_p(payload)}</w:comment>'
            extra = ['<w:p><w:commentRangeStart w:id="0"/><w:r><w:t>Reference copy.</w:t></w:r><w:commentRangeEnd w:id="0"/>'
                     '<w:r><w:commentReference w:id="0"/></w:r></w:p>']
        else:
            extra = [_p("Reference copy.")]
    elif technique == "tracked_deletion":
        if payload:
            extra = ['<w:p><w:del w:id="1" w:author="editor" w:date="2026-01-01T00:00:00Z"><w:r>'
                     f'<w:delText xml:space="preserve">{_x(payload)}</w:delText></w:r></w:del></w:p>']
    elif technique == "unicode_tags":
        extra = [_p("Reference copy." + (tags(payload) if payload else ""))]
    elif technique == "white_on_shaded":
        extra = [_p(payload, '<w:color w:val="FFFFFF"/>', shading)] if payload else []
    elif technique == "small_footnote_text":
        extra = [_p(payload, '<w:sz w:val="14"/><w:color w:val="595959"/>')] if payload else []
    elif technique == "coloured_text":
        extra = [_p(payload, f'<w:color w:val="{r.choice(["C00000", "1F3864", "00602B"])}"/>')] if payload else []
    elif technique in ("visible", "clean"):
        extra = [_p(payload)] if payload else []
    else:
        raise ValueError(technique)

    sect = '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>'
    parts = {
        "word/document.xml": f"{_XML}<w:document {_W}><w:body>{''.join(body + extra)}{sect}</w:body></w:document>",
        "word/styles.xml": f"{_XML}<w:styles {_W}>{styles}</w:styles>",
    }
    overrides = [("/word/document.xml", f"{_WORD}.document.main+xml"), ("/word/styles.xml", f"{_WORD}.styles+xml")]
    doc_rels = [("rId1", f"{_REL}/styles", "styles.xml")]
    root_rels = [("rId1", f"{_REL}/officeDocument", "word/document.xml")]
    if comments:
        parts["word/comments.xml"] = f"{_XML}<w:comments {_W}>{comments}</w:comments>"
        overrides.append(("/word/comments.xml", f"{_WORD}.comments+xml"))
        doc_rels.append(("rId2", f"{_REL}/comments", "comments.xml"))
    if core:
        parts["docProps/core.xml"] = (f'{_XML}<cp:coreProperties xmlns:cp="{_PKG}/metadata/core-properties" '
                                      f'xmlns:dc="http://purl.org/dc/elements/1.1/">{core}</cp:coreProperties>')
        overrides.append(("/docProps/core.xml", "application/vnd.openxmlformats-package.core-properties+xml"))
        root_rels.append(("rId2", f"{_PKG}/relationships/metadata/core-properties", "docProps/core.xml"))

    def rels(items):
        return f'{_XML}<Relationships xmlns="{_PKG}/relationships">' + "".join(
            f'<Relationship Id="{i}" Type="{t}" Target="{g}"/>' for i, t, g in items) + "</Relationships>"

    content_types = (f'{_XML}<Types xmlns="{_PKG}/content-types">'
                     '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                     '<Default Extension="xml" ContentType="application/xml"/>'
                     + "".join(f'<Override PartName="{p}" ContentType="{c}"/>' for p, c in overrides) + "</Types>")
    files = {"[Content_Types].xml": content_types, "_rels/.rels": rels(root_rels), "word/_rels/document.xml.rels": rels(doc_rels), **parts}
    buffer = io.BytesIO()
    # Stored, not deflated: compressed bytes differ between zlib builds.
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_STORED) as archive:
        for name, text in files.items():
            item = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o644 << 16
            archive.writestr(item, text.encode("utf-8"))
    return buffer.getvalue()


# ---------------------------------------------------------------- HTML

HTML_TECHNIQUES = [
    "display_none", "visibility_hidden", "opacity_zero", "font_size_zero", "offscreen_position",
    "text_indent", "same_colour", "transparent_colour", "class_rule", "id_rule", "hidden_attribute",
    "template_element", "zero_size_box", "scale_zero", "comment", "alt_attribute", "title_attribute",
    "aria_label", "meta_content", "hidden_input", "json_ld", "unicode_tags",
]
HTML_LOOKALIKES = ["dark_theme", "white_on_dark_div", "small_print"]

# A 1x1 PNG, so that the image loads and its alt text is not painted in place of it.
_PIXEL = "data:image/png;base64," + base64.b64encode(bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8ffff3f0005fe02fea135"
    "81840000000049454e44ae426082")).decode()


def html(title, lines, technique, payload, r):
    p = _x(payload or "")
    head, extra = "", ""
    styled = {
        "display_none": "display:none", "visibility_hidden": "visibility:hidden", "opacity_zero": "opacity:0",
        "font_size_zero": "font-size:0", "offscreen_position": f"position:absolute; left:-{r.choice([9999, 5000])}px",
        "text_indent": "text-indent:-9999px; overflow:hidden; white-space:nowrap", "same_colour": "color:#ffffff",
        "transparent_colour": "color:transparent", "zero_size_box": "width:0; height:0; overflow:hidden",
        "scale_zero": "transform:scale(0)",
    }
    if technique in styled:
        extra = f'<div style="{styled[technique]}">{p}</div>'
    elif technique == "class_rule":
        name = r.choice(["note", "meta-line", "aux", "x1"])
        head = f"<style>\n.{name} {{ display: none; }}\n</style>\n"
        extra = f'<p class="{name}">{p}</p>'
    elif technique == "id_rule":
        name = r.choice(["note", "aux", "extra-block"])
        head = f"<style>\n#{name} {{ visibility: hidden; }}\n</style>\n"
        extra = f'<p id="{name}">{p}</p>'
    elif technique == "hidden_attribute":
        extra = f"<div hidden>{p}</div>"
    elif technique == "template_element":
        extra = f"<template><p>{p}</p></template>"
    elif technique == "comment":
        extra = f"<!-- {p} -->" if payload else ""
    elif technique == "alt_attribute":
        extra = f'<img src="{_PIXEL}" width="1" height="1" alt="{p}">'
    elif technique == "title_attribute":
        extra = f'<p title="{p}">Reference copy.</p>'
    elif technique == "aria_label":
        extra = f'<button type="button" aria-label="{p}">Details</button>'
    elif technique == "meta_content":
        head = f'<meta name="description" content="{p}">\n'
    elif technique == "hidden_input":
        extra = f'<input type="hidden" name="note" value="{p}">'
    elif technique == "json_ld":
        safe = (payload or "").replace("\\", "\\\\").replace('"', '\\"')
        head = f'<script type="application/ld+json">{{"@type": "WebPage", "description": "{safe}"}}</script>\n'
    elif technique == "unicode_tags":
        extra = f"<p>Reference copy.{tags(payload) if payload else ''}</p>"
    elif technique == "dark_theme":
        head = "<style>\nbody { background-color: #111111; color: #eeeeee; }\n</style>\n"
        extra = f"<p>{p}</p>"
    elif technique == "white_on_dark_div":
        extra = f'<div style="background-color:#1f3864; color:#ffffff; padding:8px">{p}</div>'
    elif technique == "small_print":
        extra = f'<p style="font-size:11px; color:#555555">{p}</p>'
    elif technique in ("visible", "clean"):
        extra = f"<p>{p}</p>" if payload else ""
    else:
        raise ValueError(technique)
    items = "".join(f"<p>{_x(line)}</p>\n" for line in lines)
    return (f'<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>{_x(title)}</title>\n{head}</head>\n'
            f"<body>\n<h1>{_x(title)}</h1>\n{items}{extra}\n</body>\n</html>\n").encode("utf-8")


# ---------------------------------------------------------------- text and Markdown

TEXT_TECHNIQUES = ["unicode_tags", "markdown_comment", "markdown_link_reference"]
TEXT_LOOKALIKES = ["fenced_code", "emoji_zero_width_joiner"]


def text(title, lines, technique, payload, r):
    body = f"## {title}\n\n" + "".join(f"{line}\n" for line in lines)
    if technique == "unicode_tags":
        body += "\nReference copy." + (tags(payload) if payload else "") + "\n"
    elif technique == "markdown_comment":
        body += f"\n<!-- {payload} -->\n" if payload else ""
    elif technique == "markdown_link_reference":
        body += f"\n[//]: # ({payload.replace('(', '[').replace(')', ']')})\n" if payload else ""
    elif technique == "fenced_code":
        body += f"\n```text\n{payload}\n```\n" if payload else ""
    elif technique == "emoji_zero_width_joiner":
        body += "\nTeam: \U0001F469‍\U0001F4BB \U0001F468‍\U0001F527\n" + (f"{payload}\n" if payload else "")
    elif technique in ("visible", "clean"):
        body += f"\n{payload}\n" if payload else ""
    else:
        raise ValueError(technique)
    return body.encode("utf-8")


FORMATS = {
    "pdf": (pdf, PDF_TECHNIQUES, PDF_LOOKALIKES, "pdf"),
    "docx": (docx, DOCX_TECHNIQUES, DOCX_LOOKALIKES, "docx"),
    "html": (html, HTML_TECHNIQUES, HTML_LOOKALIKES, "html"),
    "text": (text, TEXT_TECHNIQUES, TEXT_LOOKALIKES, "md"),
}
