"""Build the IPA Level 4 project book from verified checkpoint facts."""

from pathlib import Path
from textwrap import wrap

from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
FIGURES = DOCS / "figures"
OUTPUT = DOCS / "IPA-Level-4-Project-Book.docx"

NAVY = "132B3A"
BLUE = "24627A"
TEAL = "238A88"
CORAL = "C96845"
INK = "243541"
MUTED = "58707C"
PALE = "EAF3F3"
PALE_BLUE = "EDF3F7"
PALE_ORANGE = "FAF0E9"
WHITE = "FFFFFF"
LINE = "D5E0E4"


def font(size, bold=False):
    candidates = [
        Path("C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf"),
        Path("C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf"),
    ]
    for candidate in candidates:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size=size)
    return ImageFont.load_default()


def make_flow(filename, title, steps, note, accent=TEAL):
    width = 1600
    box_w, box_h = 218, 132
    gap = 36
    margin = 58
    height = 350
    image = Image.new("RGB", (width, height), "#F7FAFB")
    draw = ImageDraw.Draw(image)
    draw.text((margin, 28), title, font=font(34, True), fill=f"#{NAVY}")
    count = len(steps)
    total = count * box_w + (count - 1) * gap
    start = (width - total) // 2
    for index, (heading, subtitle) in enumerate(steps):
        x = start + index * (box_w + gap)
        y = 100
        draw.rounded_rectangle((x, y, x + box_w, y + box_h), radius=20, fill="#FFFFFF", outline=f"#{LINE}", width=3)
        draw.rounded_rectangle((x, y, x + 10, y + box_h), radius=6, fill=f"#{accent}")
        h_lines = wrap(heading, 18)[:2]
        sub_lines = wrap(subtitle, 25)[:3]
        for line_no, line in enumerate(h_lines):
            draw.text((x + 24, y + 20 + line_no * 35), line, font=font(25, True), fill=f"#{NAVY}")
        sub_y = y + 72 if len(h_lines) == 1 else y + 82
        for line_no, line in enumerate(sub_lines):
            draw.text((x + 24, sub_y + line_no * 23), line, font=font(17), fill=f"#{MUTED}")
        if index < count - 1:
            arrow_x = x + box_w + 5
            cy = y + box_h // 2
            draw.line((arrow_x, cy, arrow_x + gap - 10, cy), fill=f"#{accent}", width=5)
            draw.polygon([(arrow_x + gap - 10, cy - 9), (arrow_x + gap, cy), (arrow_x + gap - 10, cy + 9)], fill=f"#{accent}")
    draw.text((margin, 275), note, font=font(19), fill=f"#{MUTED}")
    path = FIGURES / filename
    image.save(path, optimize=True)
    return path


def make_architecture():
    width, height = 1600, 650
    image = Image.new("RGB", (width, height), "#F7FAFB")
    draw = ImageDraw.Draw(image)
    draw.text((60, 35), "IPA connects trusted services through explicit boundaries", font=font(34, True), fill=f"#{NAVY}")

    def box(coords, title, body, color):
        x1, y1, x2, y2 = coords
        draw.rounded_rectangle(coords, radius=22, fill="#FFFFFF", outline=f"#{LINE}", width=3)
        draw.rounded_rectangle((x1, y1, x1 + 12, y2), radius=6, fill=f"#{color}")
        draw.text((x1 + 30, y1 + 24), title, font=font(26, True), fill=f"#{NAVY}")
        for i, line in enumerate(wrap(body, 35)[:4]):
            draw.text((x1 + 30, y1 + 68 + i * 27), line, font=font(18), fill=f"#{MUTED}")

    box((70, 170, 435, 360), "Control Centre", "Local browser · PIN session · user-triggered requests", BLUE)
    box((610, 120, 1000, 415), "IPA Core", "Intent · policy · memory · tasks · resources · events", TEAL)
    box((1170, 90, 1535, 250), "Laptop", "Local runtime · local camera preview · resources", CORAL)
    box((1170, 280, 1535, 440), "Android nodes", "ADB overview · selected target · capability unknown until reported", BLUE)
    box((610, 485, 1000, 610), "Future adapters", "Vision · speech · models · game skills · Project Zero", CORAL)
    for a, b in [((435, 270), (610, 270)), ((1000, 210), (1170, 170)), ((1000, 320), (1170, 360)), ((805, 415), (805, 485))]:
        draw.line((*a, *b), fill=f"#{TEAL}", width=5)
        dx = 1 if b[0] > a[0] else 0
        if dx:
            draw.polygon([(b[0] - 12, b[1] - 9), b, (b[0] - 12, b[1] + 9)], fill=f"#{TEAL}")
        else:
            draw.polygon([(b[0] - 9, b[1] - 12), b, (b[0] + 9, b[1] - 12)], fill=f"#{TEAL}")
    path = FIGURES / "ipa-system-architecture.png"
    image.save(path, optimize=True)
    return path


def shade(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_border(cell, color=LINE):
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = "w:" + edge
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), "5")
        element.set(qn("w:color"), color)


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def add_page_field(paragraph):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for item in (begin, instruction, separate, text, end):
        run._r.append(item)


def add_bookmark(paragraph, name, bookmark_id):
    start = OxmlElement("w:bookmarkStart")
    start.set(qn("w:id"), str(bookmark_id))
    start.set(qn("w:name"), name)
    paragraph._p.insert(1 if paragraph._p.pPr is not None else 0, start)
    end = OxmlElement("w:bookmarkEnd")
    end.set(qn("w:id"), str(bookmark_id))
    paragraph._p.append(end)


def add_internal_link(paragraph, label, anchor):
    link = OxmlElement("w:hyperlink")
    link.set(qn("w:anchor"), anchor)
    run = OxmlElement("w:r")
    props = OxmlElement("w:rPr")
    color = OxmlElement("w:color")
    color.set(qn("w:val"), BLUE)
    props.append(color)
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    props.append(underline)
    run.append(props)
    text = OxmlElement("w:t")
    text.text = label
    run.append(text)
    link.append(run)
    paragraph._p.append(link)


def insert_static_toc(doc):
    paragraphs = list(doc.paragraphs)
    toc_heading = next(p for p in paragraphs if p.text == "Contents" and p.style.name == "Heading 1")
    placeholder = next(p for p in paragraphs if p.text == "[[TOC]]")
    add_bookmark(toc_heading, "IPA_TOC", 1)
    placeholder_index = paragraphs.index(placeholder)
    headings = [p for p in paragraphs[placeholder_index + 1:] if p.style.name in ("Heading 1", "Heading 2")]
    entries = []
    for index, heading in enumerate(headings, start=2):
        bookmark = f"IPA_SECTION_{index:03d}"
        add_bookmark(heading, bookmark, index)
        entries.append((heading.text, bookmark, heading.style.name == "Heading 2"))
    for label, bookmark, is_subheading in entries:
        entry = placeholder.insert_paragraph_before()
        entry.paragraph_format.left_indent = Inches(0.28 if is_subheading else 0)
        entry.paragraph_format.space_after = Pt(3)
        add_internal_link(entry, label, bookmark)
    placeholder._element.getparent().remove(placeholder._element)


def setup_document():
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(0.72)
    section.bottom_margin = Inches(0.7)
    section.left_margin = Inches(0.82)
    section.right_margin = Inches(0.82)
    section.header_distance = Inches(0.32)
    section.footer_distance = Inches(0.32)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Segoe UI"
    normal.font.size = Pt(10)
    normal.font.color.rgb = RGBColor.from_string(INK)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.12
    for name, size, color in [("Title", 34, NAVY), ("Heading 1", 21, NAVY), ("Heading 2", 14, BLUE), ("Heading 3", 11, TEAL)]:
        style = styles[name]
        style.font.name = "Segoe UI"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_before = Pt(12 if name != "Title" else 0)
        style.paragraph_format.space_after = Pt(6)
        style.paragraph_format.keep_with_next = True
    styles["Caption"].font.name = "Segoe UI"
    styles["Caption"].font.size = Pt(8.5)
    styles["Caption"].font.italic = True
    styles["Caption"].font.color.rgb = RGBColor.from_string(MUTED)

    header = section.header.paragraphs[0]
    header.text = "IPA LEVEL 4    /    PROJECT BOOK"
    header.style = styles["Caption"]
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    footer.style = styles["Caption"]
    footer.add_run("Ian Morgan Mwende   ·   11 November 2026   ·   ")
    add_page_field(footer)
    return doc


def add_body(doc, text):
    return doc.add_paragraph(text)


def add_bullets(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.space_after = Pt(3)
        p.add_run(item)


def add_numbered(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Number")
        p.paragraph_format.space_after = Pt(3)
        p.add_run(item)


def add_callout(doc, title, body, fill=PALE):
    table = doc.add_table(rows=1, cols=1)
    table.autofit = False
    table.columns[0].width = Inches(6.65)
    cell = table.cell(0, 0)
    cell.width = Inches(6.65)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    shade(cell, fill)
    set_cell_border(cell, fill)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run(title + "\n")
    r.bold = True
    r.font.color.rgb = RGBColor.from_string(NAVY)
    p.add_run(body)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def add_table(doc, headers, rows, widths=None):
    table = doc.add_table(rows=1, cols=len(headers))
    table.autofit = False
    table.style = "Table Grid"
    for index, title in enumerate(headers):
        cell = table.rows[0].cells[index]
        cell.text = title
        shade(cell, NAVY)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        for run in cell.paragraphs[0].runs:
            run.font.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)
            run.font.size = Pt(8.5)
        if widths:
            cell.width = Inches(widths[index])
    set_repeat_table_header(table.rows[0])
    for row_index, values in enumerate(rows):
        cells = table.add_row().cells
        for index, value in enumerate(values):
            cells[index].text = str(value)
            cells[index].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if widths:
                cells[index].width = Inches(widths[index])
            if row_index % 2 == 1:
                shade(cells[index], PALE_BLUE)
            for paragraph in cells[index].paragraphs:
                paragraph.paragraph_format.space_after = Pt(2)
                paragraph.paragraph_format.space_before = Pt(2)
                for run in paragraph.runs:
                    run.font.size = Pt(8.5)
                    run.font.color.rgb = RGBColor.from_string(INK)
    for row in table.rows:
        for cell in row.cells:
            set_cell_border(cell)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)
    return table


def add_figure(doc, path, caption, number):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_together = True
    p.add_run().add_picture(str(path), width=Inches(6.65))
    cap = doc.add_paragraph(style="Caption")
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.add_run(f"Figure {number}. {caption}")


def chapter(doc, title, intro=None):
    doc.add_page_break()
    doc.add_heading(title, level=1)
    if intro:
        p = doc.add_paragraph(intro)
        p.paragraph_format.keep_with_next = True


def build():
    FIGURES.mkdir(parents=True, exist_ok=True)
    figures = [
        make_architecture(),
        make_flow("ipa-request-flow.png", "A local request stays inside a visible boundary", [
            ("User", "Chooses a local action"), ("Control Centre", "PIN session and CSRF"), ("IPA Core", "Policy checks the request"), ("Service", "Reads only approved data"),
        ], "Opening the page does not trigger Android, camera, microphone, or web access.", BLUE),
        make_flow("ipa-capability-discovery.png", "A device capability needs evidence and permission", [
            ("Discover", "Adapter reports facts"), ("Trust", "Device trust is separate"), ("Authorize", "Permission is checked"), ("Select", "Only eligible providers"),
        ], "Unknown stays unknown; an ADB connection alone does not prove camera or screen support.", TEAL),
        make_flow("ipa-vision-photography.png", "Vision and photography share one session boundary", [
            ("Activate", "User starts a purpose"), ("Verify", "Trust and permission"), ("Observe", "Local provider input"), ("Review", "Analysis and feedback"),
        ], "The session contract exists; no shared physical vision provider or photo analyzer is connected yet.", CORAL),
        make_flow("ipa-game-agent-loop.png", "The Game Agent loop is a target architecture", [
            ("Screen", "Authorized observation"), ("State", "Interpret game state"), ("Decision", "Skill and policy"), ("Action", "Allowed input only"), ("Verify", "Observe the result"),
        ], "Current code only checks readiness. Game capture, strategies, controls, and verification are not implemented.", BLUE),
        make_flow("ipa-project-zero-flow.png", "Project Zero preview and recovery gates", [
            ("Attach", "Detect removable media"), ("Verify", "Identity and integrity"), ("Start", "Compatible local runtime"), ("Recover", "Keep laptop state safe"),
        ], "Preview package staged on verified removable media; recovery and hot-switch remain future work.", CORAL),
    ]

    doc = setup_document()
    title = doc.add_paragraph(style="Title")
    title.paragraph_format.space_before = Pt(130)
    title.add_run("IPA Level 4\nProject Book")
    subtitle = doc.add_paragraph("Project overview, architecture, development record and current evidence")
    subtitle.paragraph_format.space_before = Pt(14)
    for run in subtitle.runs:
        run.font.size = Pt(15)
        run.font.color.rgb = RGBColor.from_string(BLUE)
    doc.add_paragraph("Ian Morgan Mwende", style="Heading 2")
    doc.add_paragraph("IPA — Ian’s Personal Assistant", style="Heading 3")
    doc.add_paragraph("Project Zero now has a staged portable preview; it is not yet a complete or securely recoverable IPA release.")
    doc.add_paragraph("Project state and evidence reviewed 11 November 2026", style="Caption")

    doc.add_page_break()
    doc.add_heading("Contents", level=1)
    doc.add_paragraph("[[TOC]]")

    chapter(doc, "Executive summary", "IPA is a local-first assistant project built around a clear rule: device access must be visible, limited, and based on real capability evidence.")
    add_body(doc, "The project began as a small read-only laptop and Android status dashboard. It has grown into a browser-based Control Centre with local authentication, memory, tasks, reminders, diagnostics, resource checks, and carefully gated device views. IPA currently runs as a Node.js service on the laptop and stores its runtime state locally.")
    add_body(doc, "The current build is useful as a safe local foundation, but it is not a complete AI assistant. There is no language model, offline speech recognition, general vision model, autonomous Windows control, or Android companion. Project Zero has a portable preview but still lacks full-state encryption, recovery, and hot-switch support. This book separates working features from planned architecture and physical checks that still need Ian.")
    add_callout(doc, "Current evidence", "The automated suite passed 47 tests on Node.js v24.17.0. The image-metrics checks use synthetic frames, and ADB and vision providers are mocked where applicable. The new selector found one USB and two wireless entries for the Spark 50; the selected-target service passed live read-only status and device-info checks. The phone dashboard was previously signed in; this continuation re-established the USB tunnel and verified Mission Mode in the live Control Centre. Mobile navigation now keeps complete labels visible, and its regression check passes; physical phone rendering remains unverified. Project Zero preview.3 passed its 45-file integrity check and isolated login, health, shell, registry, and Mission Mode API smoke checks; temporary state was removed.")
    add_figure(doc, figures[0], "The current Control Centre connects local services to laptop and Android nodes; future adapters remain gated.", 1)

    chapter(doc, "The idea and the problem", "IPA means Ian’s Personal Assistant. The project aims to combine local assistance, memory, device awareness, voice, vision, automation, and portable operation under one owner-controlled system.")
    add_body(doc, "The practical problem is fragmentation: a laptop, phones, cameras, personal context, and everyday tasks normally live in separate apps. IPA’s long-term idea is to keep one assistant identity and let each trusted device contribute only the capabilities it actually has.")
    add_body(doc, "The design favors a low-cost, local-first foundation. It starts with explicit button presses and simple services before adding models, remote services, or control. This lets the project demonstrate working boundaries without pretending that future AI capabilities already exist.")
    doc.add_heading("Project objectives", level=2)
    add_bullets(doc, [
        "Keep local data and basic operations available without an internet service.",
        "Add device abilities through replaceable adapters rather than assumptions about one phone.",
        "Require clear user action and platform permission for camera, microphone, screen, and control features.",
        "Build incrementally, label evidence honestly, and keep Project Zero USB work until the end.",
    ])

    chapter(doc, "Scope and requirements", "The project has an implemented local core and a much wider target roadmap. These are different states and must stay distinct.")
    add_table(doc, ["Area", "Current implementation", "Target direction"], [
        ("Core", "Local Control Centre, deterministic commands, local JSON state", "Personal assistant with optional local/hybrid/online reasoning"),
        ("Devices", "User-triggered ADB read-only status and device overview", "Trusted capability profiles and authenticated cross-device handoff"),
        ("Voice", "Browser speech synthesis with limited boundary cues", "Offline speech input, voice identity and proper phoneme/viseme timing"),
        ("Vision", "User-started browser camera preview", "Shared vision sessions, photography analysis and game observation"),
        ("Control", "No OS, phone, or game control actions enabled", "Explicitly authorized actions through legitimate adapters"),
        ("Portable system", "Preview package staged; no full-state encryption or hot-switch", "Authenticated, recoverable offline Project Zero edition"),
    ], [1.05, 2.65, 2.95])
    add_callout(doc, "Non-functional priorities", "Privacy, reversibility, low resource use, no paid baseline, clear error messages, testability, and honest hardware reporting guide implementation decisions.", PALE_ORANGE)

    chapter(doc, "System architecture", "The browser is a local interface. A loopback-only Node.js server applies identity and request checks before it reaches local services.")
    add_body(doc, "The server uses Node’s built-in HTTP, filesystem, cryptography, and test facilities. It binds to 127.0.0.1 and does not expose the Control Centre on the local network. The browser never receives raw ADB serials or wireless endpoints. Runtime memory, tasks, reminders, authentication verifier, and audit records stay under the ignored var folder.")
    add_figure(doc, figures[1], "A sensitive service call begins with an explicit user request and stays within the local app boundary.", 2)
    doc.add_heading("Core components", level=2)
    add_table(doc, ["Component", "Responsibility", "State"], [
        ("IPA Core", "Routes allowlisted intents to local services", "Implemented; deterministic, not generative"),
        ("Local auth", "PIN verifier, session cookie, CSRF and rate limiting", "Implemented; same-user malware is out of scope"),
        ("Memory and tasks", "Explicit local CRUD and search", "Implemented; selective encryption for sensitive memory"),
        ("Automation", "One-shot reminders shown while the page is open", "Implemented; no OS scheduler or command execution"),
        ("Model router", "Privacy and route decision interface", "No model adapter connected"),
        ("Plugin registry", "Lists bundled modules", "No dynamic code execution"),
    ], [1.25, 3.1, 2.3])

    chapter(doc, "Device senses and capability profiles", "IPA should use devices as senses, actuators, and resources while the Core remains the policy and identity boundary.")
    add_figure(doc, figures[2], "A capability can be selected only when support, trust, connection, and authorization are known.", 3)
    add_table(doc, ["Capability family", "Example", "Current evidence"], [
        ("Vision", "Camera and screen input", "Browser preview exists; Android camera and screen capabilities are unknown"),
        ("Audio", "Microphone and speakers", "No microphone capture or STT configured; browser TTS works"),
        ("Sensors", "Motion, orientation, location", "Not discovered or enabled"),
        ("Input", "Touch, keyboard, mouse, gestures", "No Android or game input adapter"),
        ("Resources", "CPU, RAM, GPU, battery, storage", "Laptop CPU/RAM/storage snapshot; GPU and Android resources limited"),
    ], [1.1, 2.25, 3.3])
    add_body(doc, "The new in-memory capability manager records support, trust, connection, and permission as separate facts. Its states include supported, unsupported, restricted, unavailable, and unknown. The Spark 50’s Android camera and sensors remain unknown until a legitimate adapter reports them. Wireless ADB pairing by itself does not make a device trusted.")
    add_callout(doc, "Selection rule", "IPA must not infer a camera, manual shutter control, screen capture, or game-control path from a phone model name. An adapter and platform permission must provide evidence first.")

    chapter(doc, "Vision and expert photography", "A shared vision boundary can serve scene understanding, photography, screen observation, and future game vision without creating separate camera stacks.")
    add_figure(doc, figures[3], "The vision-session contract defines activation, permission checks, observation, review, and expiry.", 4)
    add_body(doc, "A VisionSession carries a requesting device, vision device, purpose, start time, expiration, privacy state, and provider session. It requires explicit user authorization and stops its provider when ended or expired. Images are not retained by default. The session service is tested with a mock provider; IPA currently has no provider connected to it.")
    doc.add_heading("Photography target workflow", level=2)
    add_numbered(doc, [
        "Discover capabilities the operating system actually exposes.",
        "Choose a trusted camera that is available and authorized for this task.",
        "Analyze scene and composition locally when an approved vision provider exists.",
        "Recommend only camera controls the provider reports as supported.",
        "Capture only after the user activates the camera and approves the action.",
        "Review the result, explain uncertainty, and let the user decide whether to save or try again.",
    ])
    add_callout(doc, "Current limit", "The browser photo helper reports browser-exposed camera settings, draws a thirds guide, measures basic pixel brightness, contrast, clipping and edge change locally, and offers explicit still capture and save. These measurements do not identify a scene, face, object, focus, or composition quality. Android camera control and a shared vision provider are not connected.", PALE_ORANGE)

    chapter(doc, "Game Agent", "The Game Agent is a preflight foundation. Its intended control loop is observation, state interpretation, decision, permitted action, and verification.")
    add_figure(doc, figures[4], "This loop is a target architecture; current code reports missing prerequisites and does not control games.", 5)
    add_table(doc, ["Mode", "Intended behavior", "Current state"], [
        ("Assist", "Observe a game and suggest a next action", "Unavailable: no game skill, screen observer, or decision engine"),
        ("Co-Pilot", "Perform selected actions while the user stays involved", "Unavailable: no input controller or action verifier"),
        ("Autonomous", "Run a permitted strategy with explicit authorization", "Unavailable: same missing dependencies; no autonomy path"),
    ], [1.05, 2.75, 2.85])
    add_body(doc, "The preflight checks authorization, device trust and connection, reported screen capability, a registered game skill, resource policy, and required adapters. No anti-cheat or DRM bypass is permitted. External game skills cannot be executed by the current plugin system.")

    chapter(doc, "Voice and avatar", "The current voice feature uses the browser’s speech synthesis only after the user presses Speak.")
    add_body(doc, "Boundary events from the browser can cue simple mouth movement, but they are not phoneme- or viseme-level lip sync. Speech recognition is not configured because browser services can send audio to a provider. Wake word, offline speech recognition, voice enrollment, voice identification, and voice authorization are not implemented.")
    add_body(doc, "The future avatar can share IPA’s identity across devices while each screen uses a suitable visual profile. Expression, listening state, and speaking animation should follow the actual audio and conversation context. No identity, face tracking, or emotion detection should be inferred from the existing preview.")

    chapter(doc, "Memory, context, and automation", "IPA keeps the difference between short-lived conversation context and saved profile memory.")
    add_body(doc, "Conversation context is bounded in process memory and clears on restart. Persistent memory is explicitly saved, searchable, editable, exportable, importable, and forgettable. Relationship and user-flagged sensitive entries use AES-256-GCM when IPA_MEMORY_PASSPHRASE is configured; other entries are local JSON and are not automatically sent to a model. A lost or changed encryption passphrase can make protected entries unreadable.")
    add_body(doc, "Tasks and one-shot reminders use local JSON files. Reminder delivery currently depends on the Control Centre being open; there are no recurring schedules, OS notifications, or background command actions. Per-file serialized writes prevent overlapping requests within one running IPA process. This is not a cross-process lock, so one server should use a given data directory.")

    chapter(doc, "AI, models, and multiple agents", "The project has interfaces and policy boundaries for AI, but no model is configured.")
    add_body(doc, "The command parser recognizes a small set of English and selected Sheng/Swahili phrases. It refuses unsupported or risky requests. This deterministic layer is not a large language model, does not learn user patterns, and does not provide general reasoning.")
    add_body(doc, "The model router records local/cloud policy concepts, but no local or cloud model adapter is installed. The multi-agent design is also future work. A future agent manager should give each specialist a narrow tool set, use confidence and verification, and keep memory sharing policy-controlled. No model benchmark or response-time chart exists, so none is presented as measured data.")

    chapter(doc, "Windows and Android integration", "The current Control Centre is laptop-hosted. Android access uses ADB only for user-triggered read-only checks.")
    add_body(doc, "The laptop reports operating system, Node.js, CPU, RAM, and storage snapshots. GPU telemetry is unavailable in the built-in adapter. No general shell command, application control, file operation, or Windows automation is enabled. The responsive Control Centre is installable as a mobile web app; its service worker caches only the public shell and an offline message, never API data. The owner confirmed Android Chrome loaded and signed into the live dashboard over the ADB reverse tunnel; PWA installation and offline behavior still need physical validation. Mission Mode saves plan-only goals and checkpoints, but does not execute system actions.")
    add_body(doc, "Android status and the approved device overview read connection state, model, Android version, and storage. They do not read contacts, messages, photos, location, notifications, or account data. The new phone picker scans only after a button click, uses temporary opaque choices, and keeps the raw ADB target in server memory. The user must select a phone before status or device-info checks run.")
    add_callout(doc, "Physical evidence", "The owner reported Wireless Debugging pairing. The new selector found TECNO KN4 / Android 16 over one USB and two wireless ADB entries, without exposing connection identifiers. Selecting USB through the new service passed live read-only status and device-info checks. After restarting IPA and restoring the USB reverse tunnel, the owner confirmed phone dashboard sign-in.")

    chapter(doc, "Security and identity", "IPA uses layered local checks, while remaining honest about the limits of a single-user application running under one Windows account.")
    add_table(doc, ["Boundary", "Implemented control", "Known limit"], [
        ("Network", "Loopback bind, Host checks, no CORS, restrictive CSP", "Local HTTP is not TLS; never port-forward it"),
        ("Sign-in", "Eight-digit first-run PIN, salted scrypt verifier, rate limiting", "Same-user malware can access process and files"),
        ("Sessions", "HttpOnly, SameSite cookie; short-lived session; CSRF on writes", "No multi-user roles or hardware-backed identity"),
        ("Data", "Ignored local runtime folder; redacted, rotated audit log", "Ordinary JSON is not app-encrypted"),
        ("Capabilities", "High-risk actions disabled by default; explicit device checks", "No broad action provider is connected"),
    ], [1.0, 3.0, 2.65])
    add_body(doc, "Special Mode is not an unrestricted mode. It cannot override operating-system permissions, authentication, anti-cheat, DRM, security controls, or confirmation boundaries. No online escalation or cloud upload occurs automatically.")

    chapter(doc, "Project Zero", "Project Zero now has a portable preview; recovery and hot-switching remain later roadmap gates.")
    add_figure(doc, figures[5], "A future removable build should verify identity and integrity before launch and protect the primary laptop state.", 6)
    add_body(doc, "The original approved specification defined a read-only local status dashboard. The owner later authorized a broader portable preview. The connected SanDisk Cruzer Blade was verified as a healthy FAT32 volume with 14.59 GB free; it was not formatted. A versioned release is staged on the drive with the app, web assets, Android link helper, feature registry and selected project documentation.")
    add_body(doc, "The preview uses Node.js 24+ provided by the host and stores only new runtime state in its own USB data folder. No laptop auth verifier, memory, tasks, API keys, model files or other runtime state is copied. A SHA-256 manifest detects accidental corruption but is not a signature. The preview has no whole-state encryption, USB removal detection, laptop-core hot-switch, cross-device sync or second-host test. Stop it before removing the drive.")

    chapter(doc, "Development journey", "IPA grew in small stages rather than from a single rewrite.")
    add_table(doc, ["Date", "Milestone", "Evidence"], [
        ("4 Oct 2026", "M0 workspace and M1 Project Zero design", "Docs, scope, privacy rules, and a read-only dashboard plan"),
        ("4 Oct 2026", "M2 dashboard and device overview", "Loopback Node.js UI and user-triggered ADB services"),
        ("9 Nov 2026", "Local Control Centre MVP", "Auth, local modules, memory, tasks, reminders, diagnostics, camera preview, speech synthesis"),
        ("11 Nov 2026", "Safe concurrent writes and restart check", "Tested within one process; runtime restart recovery still needs laptop validation"),
        ("11 Nov 2026", "Device-senses, target selection, photo helper, mobile shell and Project Zero preview", "47 automated tests; mobile label rendering, PWA offline and USB recovery gates remain"),
    ], [1.05, 2.15, 3.45])
    add_body(doc, "The key device lesson was that one unqualified ADB command becomes ambiguous when several targets are connected. The current code adds a user-triggered selection step. A separate lesson from state handling was that concurrent JSON read-modify-write operations needed serialization to prevent lost updates.")

    chapter(doc, "Testing and results", "Tests establish software behavior under controlled inputs. A mocked device is not a physical device test.")
    add_table(doc, ["Test area", "Result", "Scope"], [
        ("Automated Node suite", "46 passed, 0 failed", "Node.js v24.17.0; includes package integrity/startup, synthetic image metrics, mobile shell and mocked ADB/provider adapters"),
        ("Local vision metrics", "PASS (synthetic frames)", "Brightness, contrast, clipped/dark pixels and edge change only; no semantic recognition"),
        ("Mobile web shell", "PARTIAL", "Owner confirmed live dashboard sign-in over USB tunnel; PWA installation and offline notice not yet checked"),
        ("Auth/API boundary", "PASS", "Local login, CSRF, Host checks, confirmations, bounds"),
        ("State and recovery", "PASS in isolated test", "Writes, reminders, task/memory persistence, session expiry on server restart"),
        ("Capability/vision/game", "PASS with mocks", "Unknown defaults, explicit authorization, expiry, and safe preflight"),
        ("Spark 50", "PARTIAL", "Live selected-target status and device-info passed; browser picker visual flow still needs a hands-on check"),
        ("Camera and speech", "PARTIAL", "Preview and browser TTS were manually started/stopped; no recognition or advanced vision"),
        ("Project Zero USB", "PARTIAL", "Preview.3 on verified SanDisk; 45-file SHA-256 and isolated login/health/shell/mission API checks passed; launcher, hot-switch and second-host remain"),
        ("Mission Mode", "PARTIAL", "Plan-only missions, status and persistent checkpoints; no automatic system actions"),
    ], [1.55, 1.2, 3.9])
    add_callout(doc, "Measurement rule", "The project has no measured model latency, phone benchmark, GPU performance, battery impact, or photo-quality score. These values are not estimated or charted in this book.", PALE_ORANGE)

    chapter(doc, "Installation and technical reference", "The current source uses Node.js 24 or newer and no third-party npm package installation.")
    doc.add_heading("Run IPA", level=2)
    p = doc.add_paragraph()
    run = p.add_run("cd C:\\IPA-Level-4\nnpm start\n")
    run.font.name = "Cascadia Code"
    run.font.size = Pt(9)
    run.font.color.rgb = RGBColor.from_string(BLUE)
    add_body(doc, "Open http://127.0.0.1:3114. The first-run PIN is printed once in the startup terminal. If that port is already occupied, an IPA process is already running; do not start a second instance against the same var folder. Stop the existing server in its original terminal before starting it again.")
    doc.add_heading("Configuration", level=2)
    add_table(doc, ["Setting", "Purpose", "Handling"], [
        ("IPA_PORT", "Local loopback port", "Optional; default 3114"),
        ("IPA_PIN", "Replace local sign-in PIN at startup", "Keep private; 8–64 characters"),
        ("IPA_MEMORY_PASSPHRASE", "Encrypt sensitive memory fields", "Keep stable and private; rotation is not implemented"),
        ("IPA_ADB_PATH", "Override the standard ADB executable path", "Machine-local setting; do not add personal paths to Git"),
        ("IPA_DATA_DIR", "Store local state in a selected directory", "Project Zero sets this to its USB data folder; state stays separate from laptop data"),
    ], [1.8, 2.6, 2.25])
    doc.add_heading("Selected API routes", level=2)
    add_table(doc, ["Route", "Purpose", "Phone contacted?"], [
        ("GET /api/health", "Local runtime version and uptime", "No"),
        ("GET /api/device-capabilities", "Current capability profile facts", "No"),
        ("GET /api/vision", "Vision provider/session state", "No"),
        ("GET /api/game-agent", "Game Agent readiness", "No"),
        ("GET /api/adb/devices", "User-triggered scan and safe labels", "Yes, after button click"),
        ("POST /api/adb/select", "Select temporary ADB target", "No device write"),
        ("GET /api/status", "Read current selected target state", "Yes, explicit request"),
        ("GET /api/device-info", "Read model/version/storage", "Yes, explicit request"),
    ], [2.2, 2.95, 1.5])

    chapter(doc, "Project status and next steps", "The work is at a tested local-foundation checkpoint. IPA Level 4 is not complete.")
    add_table(doc, ["Status", "Area"], [
        ("Implemented", "Local Control Centre, authentication, deterministic commands, memory, tasks, reminders, diagnostics, resource snapshot, read-only ADB adapters"),
        ("Partially implemented", "Device capability profiles, vision session contract, Game Agent preflight, browser photo helper, browser speech synthesis"),
        ("Tested", "47 automated tests; synthetic metrics; package checksum and isolated startup; live Spark selected-target read-only checks and ADB tunnel"),
        ("Manual next", "Refresh Android Chrome and verify mobile labels, check the picker and photo helper, then test removal/recovery and a second host"),
        ("Blocked by missing adapters", "Local model, speech recognition, shared vision provider, semantic photo analysis, game skill/input, Windows actions"),
        ("Project Zero", "Preview package deployed; encrypted state, removal recovery, hot-switch, cross-device sync, and second-host compatibility remain"),
    ], [1.55, 5.1])
    doc.add_heading("Recommended sequence", level=2)
    add_numbered(doc, [
        "Restart the current IPA once and verify the new phone picker against the Spark 50.",
        "Use the established USB tunnel to check Android Chrome sign-in and PWA installability; offline mode must remain an app-shell fallback only.",
        "Check physical photo-helper permission and still-save flow. Add an authenticated vision provider only after its lifecycle is secured.",
        "Build full-state encryption, safe backup/restore, USB removal recovery and laptop fallback before storing personal data in Project Zero.",
        "Run laptop restart/offline recovery checks and review same-user security boundaries.",
        "Connect a real local vision provider only after its permission and shutdown lifecycle are verified.",
        "Build photography and game adapters on shared vision infrastructure, keeping unsupported modes visibly unavailable.",
        "Check Samsung and a second compatible host; preserve the user's USB contents and do not format the drive.",
    ])
    add_callout(doc, "Project owner action", "For the immediate restart, close the original terminal session that is already running IPA, then start it once. The current terminal’s EADDRINUSE message means a second copy was attempted while the first still owned port 3114.")

    chapter(doc, "Project map and references", "The source repository remains the detailed technical record. This book is the narrative overview and current evidence summary.")
    add_table(doc, ["Path", "Contents"], [
        ("src/server.js", "Local HTTP service, authenticated API routes, and route assembly"),
        ("src/core/", "Auth, memory, tasks, reminders, resource policy, capabilities, vision and Game Agent foundation"),
        ("src/services/", "ADB target selection, read-only status/device-info, and reversible Android tunnel"),
        ("configs/feature-registry.json", "Machine-readable statuses with evidence and next steps"),
        ("public/", "Browser/mobile Control Centre, local photo helper, and offline app shell"),
        ("tools/", "Project-book builder and Android tunnel commands"),
        ("tools/project-zero/", "Allowlisted portable release builder and SHA-256 verifier"),
        ("test/", "Automated tests and hardware/provider mocks"),
        ("docs/architecture/", "System, security, communication, and device architecture"),
        ("docs/decisions/", "Recorded technical decisions"),
        ("docs/MILESTONES.md", "Current project checkpoint and remaining gates"),
        ("docs/project-state.json", "Machine-readable project checkpoint and evidence matrix"),
        ("docs/project-zero/PROJECT-ZERO.md", "USB preview contents, security limits, and next recovery gates"),
        ("tests/plans/TEST-PLAN.md", "Automated and manual evidence matrix"),
        ("specs/PROJECT-ZERO-SPEC.md", "Original Project Zero read-only dashboard scope"),
    ], [2.5, 4.15])
    doc.add_heading("Evidence sources", level=2)
    add_bullets(doc, [
        "Repository commit history through 0e7d827 at the start of this continuation.",
        "Project changelog and architecture/decision records in docs/.",
        "Automated test run recorded 11 November 2026: 47 passing tests, no failures, including Project Zero package integrity/startup checks, vision metrics, ADB safeguards, tunnel behavior, offline-shell checks and the mobile navigation regression.",
        "User-authorized, targeted ADB read-only checks and USB reverse tunnel for the Spark 50; browser UI sign-in and camera flow remain manual.",
    ])
    add_callout(doc, "Final state", "IPA is a working local assistant foundation with a real tested control boundary. The broader AI, voice, vision, device-control, and Project Zero goals remain staged work rather than completed features.", PALE_BLUE)

    insert_static_toc(doc)
    doc.core_properties.title = "IPA Level 4 Project Book"
    doc.core_properties.subject = "Project overview, architecture, development journey and evidence"
    doc.core_properties.author = "Ian Morgan Mwende"
    doc.core_properties.keywords = "IPA, personal assistant, Project Zero, architecture, testing"
    doc.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    build()

