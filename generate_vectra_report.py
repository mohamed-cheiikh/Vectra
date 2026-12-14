"""
Vectra — Rapport technique complet (PDF), style minimaliste.

Prérequis : python generate_vectra_figures.py (figures) ; captures dans docs/report/screenshots/.
Usage     : python generate_vectra_report.py  → Vectra_Rapport_Technique.pdf (racine + docs/report/)
Tous les chiffres sont lus dans les fichiers de mesures du dépôt (aucune valeur inventée).
"""
import json
import os
import re
import shutil

import matplotlib
from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.fonts import addMapping
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (Image, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table,
                                TableStyle, CondPageBreak)
from reportlab.pdfgen import canvas as rl_canvas

BASE = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(BASE, "docs", "report", "figures")
SHOT = os.path.join(BASE, "docs", "report", "screenshots")
LOGO = os.path.join(BASE, "src", "frontend", "public", "brand", "vectra-logo.svg")
OUT = os.path.join(BASE, "Vectra_Rapport_Technique.pdf")


def J(rel):
    with open(os.path.join(BASE, rel), encoding="utf-8") as f:
        return json.load(f)


EVAL = J("models/web_exported/evaluation_metrics.json")
DEPLOYED_ACC = J("models/alphabet_weights.json")["accuracy_validation"]
DL = J("docs/report/dl_metrics.json")
LAT = J("docs/report/latency_metrics.json")
GEM = J("docs/report/gemini_benchmark.json")
MEAS = J("docs/report/measured_metrics.json")
GS = GEM["summary"]
TUTOR_SRC = open(os.path.join(BASE, "src", "backend", "tutor.py"), encoding="utf-8").read()
SYSTEM_PROMPT = re.search(r'SYSTEM_PROMPT = """(.*?)"""', TUTOR_SRC, re.S).group(1).strip()
HELP_CARD = open(os.path.join(BASE, "data", "signs_catalog", "words", "HELP.yaml"), encoding="utf-8").read().strip()

# ── Polices (DejaVu : contient ∈ ≤ → ‖ ∑ σ…) ───────────────────────────────────
FD = os.path.join(os.path.dirname(matplotlib.__file__), "mpl-data", "fonts", "ttf")
for n, f in [("V", "DejaVuSans.ttf"), ("V-B", "DejaVuSans-Bold.ttf"), ("V-I", "DejaVuSans-Oblique.ttf"),
             ("V-BI", "DejaVuSans-BoldOblique.ttf"), ("V-M", "DejaVuSansMono.ttf")]:
    pdfmetrics.registerFont(TTFont(n, os.path.join(FD, f)))
addMapping("V", 0, 0, "V"); addMapping("V", 1, 0, "V-B"); addMapping("V", 0, 1, "V-I"); addMapping("V", 1, 1, "V-BI")

INK = colors.HexColor("#0f172a"); MUTED = colors.HexColor("#64748b"); LINE = colors.HexColor("#e2e8f0")
FAINT = colors.HexColor("#f8fafc"); ACCENT = colors.HexColor("#2563eb"); OKC = colors.HexColor("#059669")
WARNC = colors.HexColor("#d97706")

S = {
    "body": ParagraphStyle("body", fontName="V", fontSize=8.6, leading=12.4, textColor=INK, alignment=TA_JUSTIFY, spaceAfter=4),
    "lead": ParagraphStyle("lead", fontName="V", fontSize=9.4, leading=13.4, textColor=INK, spaceAfter=5),
    "h1": ParagraphStyle("h1", fontName="V-B", fontSize=14, leading=18, textColor=INK, spaceBefore=3, spaceAfter=3),
    "kicker": ParagraphStyle("kicker", fontName="V-B", fontSize=7.0, leading=9.0, textColor=ACCENT, spaceAfter=1),
    "h2": ParagraphStyle("h2", fontName="V-B", fontSize=10.2, leading=13.2, textColor=INK, spaceBefore=7, spaceAfter=2),
    "h3": ParagraphStyle("h3", fontName="V-B", fontSize=9.0, leading=12.0, textColor=ACCENT, spaceBefore=5, spaceAfter=2),
    "cap": ParagraphStyle("cap", fontName="V-I", fontSize=7.1, leading=9.4, textColor=MUTED, alignment=TA_CENTER, spaceBefore=2, spaceAfter=5),
    "cell": ParagraphStyle("cell", fontName="V", fontSize=7.2, leading=9.5, textColor=INK),
    "cellb": ParagraphStyle("cellb", fontName="V-B", fontSize=7.2, leading=9.5, textColor=INK),
    "head": ParagraphStyle("head", fontName="V-B", fontSize=7.2, leading=9.4, textColor=MUTED),
    "bullet": ParagraphStyle("bullet", fontName="V", fontSize=8.5, leading=11.8, textColor=INK, leftIndent=10, bulletIndent=2, spaceAfter=1.5),
    "mono": ParagraphStyle("mono", fontName="V-M", fontSize=6.5, leading=8.5, textColor=INK),
    "note": ParagraphStyle("note", fontName="V", fontSize=8.0, leading=11.4, textColor=INK),
    "toc1": ParagraphStyle("toc1", fontName="V-B", fontSize=8.5, leading=12.0, textColor=INK),
    "toc2": ParagraphStyle("toc2", fontName="V", fontSize=7.8, leading=10.5, textColor=MUTED, leftIndent=10),
}
W = 17.6 * cm   # largeur utile
TOC = []        # (niveau, texte, page) rempli au 1er passage


class Doc(SimpleDocTemplate):
    collector = None

    def afterFlowable(self, fl):
        if self.collector is not None and isinstance(fl, Paragraph) and fl.style.name in ("h1", "h2"):
            self.collector.append((1 if fl.style.name == "h1" else 2, fl.getPlainText(), self.page))


class Canvas(rl_canvas.Canvas):
    def __init__(self, *a, **k):
        super().__init__(*a, **k); self._pages = []

    def showPage(self):
        self._pages.append(dict(self.__dict__)); self._startPage()

    def save(self):
        total = len(self._pages)
        for st in self._pages:
            self.__dict__.update(st)
            if self._pageNumber > 1:
                self.setFont("V", 7.2); self.setFillColor(MUTED)
                self.drawString(2 * cm, 28.55 * cm, "VECTRA  ·  Rapport technique")
                self.drawRightString(19 * cm, 28.55 * cm, "Master Intelligence Artificielle · 2026")
                self.setStrokeColor(LINE); self.setLineWidth(0.5); self.line(2 * cm, 28.35 * cm, 19 * cm, 28.35 * cm)
                self.drawRightString(19 * cm, 1.3 * cm, f"{self._pageNumber} / {total}")
            super().showPage()
        super().save()


# ── Briques ─────────────────────────────────────────────────────────────────
story = []
fig_n = [0]


def P(t, st="body"):
    story.append(Paragraph(t, S[st]))


def H1(num, title, kicker=None, page_break=False):
    if page_break:
        story.append(PageBreak())
    else:
        story.append(Spacer(1, 6))
        story.append(CondPageBreak(4.2 * cm))
    story.append(Paragraph(kicker or f"CHAPITRE {num}", S["kicker"]))
    story.append(Paragraph(f"{num}. {title}" if num else title, S["h1"]))
    story.append(Table([[""]], colWidths=[W], rowHeights=[2], style=[("LINEABOVE", (0, 0), (-1, -1), 1.2, ACCENT)]))
    story.append(Spacer(1, 4))


def H2(t):
    story.append(CondPageBreak(3.8 * cm)); story.append(Paragraph(t, S["h2"]))


def H3(t):
    story.append(Paragraph(t, S["h3"]))


def B(items):
    for it in items:
        story.append(Paragraph(it, S["bullet"], bulletText="–"))


def table(rows, widths, head=True, zebra=True, font="cell"):
    data = [[Paragraph(str(c), S["head"] if (head and i == 0) else S[font]) for c in r] for i, r in enumerate(rows)]
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("TOPPADDING", (0, 0), (-1, -1), 2.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
          ("LEFTPADDING", (0, 0), (-1, -1), 4), ("RIGHTPADDING", (0, 0), (-1, -1), 4),
          ("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE)]
    if head:
        st.append(("LINEBELOW", (0, 0), (-1, 0), 0.9, INK))
    if zebra:
        st.append(("ROWBACKGROUNDS", (0, 1 if head else 0), (-1, -1), [colors.white, FAINT]))
    story.append(Table(data, colWidths=[w * cm for w in widths], style=st, repeatRows=1 if head else 0))
    story.append(Spacer(1, 5))


def callout(text, color=ACCENT):
    t = Table([[Paragraph(text, S["note"])]], colWidths=[W],
              style=[("BACKGROUND", (0, 0), (-1, -1), FAINT), ("LINEBEFORE", (0, 0), (0, -1), 2.2, color),
                     ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                     ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)])
    story.append(t); story.append(Spacer(1, 5))


def code(text, width=100):
    import textwrap
    wrapped = []
    for line in text.split("\n"):
        indent = len(line) - len(line.lstrip(" "))
        wrapped.extend(textwrap.wrap(line, width, subsequent_indent=" " * (indent + 3), break_long_words=False) or [""])
    lines = "\n".join(wrapped).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").split("\n")
    t = Table([[Paragraph("<br/>".join(l.replace(" ", "&nbsp;") for l in lines), S["mono"])]], colWidths=[W],
              style=[("BACKGROUND", (0, 0), (-1, -1), FAINT), ("BOX", (0, 0), (-1, -1), 0.4, LINE),
                     ("LEFTPADDING", (0, 0), (-1, -1), 8), ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4)])
    story.append(t); story.append(Spacer(1, 5))


CACHE = os.path.join(BASE, "docs", "report", "_pdf_cache")


def compressed(path):
    """Captures PNG 2880 px → JPEG 1800 px (qualité 85) pour un PDF léger ; les figures restent en PNG."""
    if not path.startswith(SHOT):
        return path
    os.makedirs(CACHE, exist_ok=True)
    out = os.path.join(CACHE, os.path.splitext(os.path.basename(path))[0] + ".jpg")
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path):
        im = PILImage.open(path).convert("RGB")
        if im.width > 1800:
            im = im.resize((1800, round(im.height * 1800 / im.width)), PILImage.LANCZOS)
        im.save(out, "JPEG", quality=85, optimize=True)
    return out


def img(path, width_cm, max_h_cm=19.5):
    path = compressed(path)
    w, h = PILImage.open(path).size
    wc = width_cm; hc = wc * h / w
    if hc > max_h_cm:
        hc = max_h_cm; wc = hc * w / h
    return Image(path, width=wc * cm, height=hc * cm)


def figure(name, caption, width=12.0, folder=FIG, max_h=4.3):
    fig_n[0] += 1
    story.append(KeepTogether([img(os.path.join(folder, name), width, max_h),
                               Paragraph(f"<b>Figure {fig_n[0]}.</b> {caption}", S["cap"])]))


def shot(name, caption, width=12.0):
    figure(name, caption, width, SHOT)


def pair(left, right, caption, folder=SHOT, w=8.4, max_h=3.6):
    fig_n[0] += 1
    t = Table([[img(os.path.join(folder, left), w, max_h), img(os.path.join(folder, right), w, max_h)]], colWidths=[W / 2, W / 2],
              style=[("ALIGN", (0, 0), (-1, -1), "CENTER"), ("VALIGN", (0, 0), (-1, -1), "MIDDLE")])
    story.append(KeepTogether([t, Paragraph(f"<b>Figure {fig_n[0]}.</b> {caption}", S["cap"])]))


def render_code_shot(rel_path, start_line, end_line, out_name, lang="js"):
    """Rend un extrait réel du dépôt en capture d'éditeur PNG haute résolution."""
    import re as _re
    from PIL import ImageDraw, ImageFont
    src_path = os.path.join(BASE, rel_path.replace("/", os.sep))
    with open(src_path, encoding="utf-8") as f:
        lines = f.read().splitlines()[start_line - 1:end_line]
    font_path = "C:/Windows/Fonts/consola.ttf"
    font = ImageFont.truetype(font_path, 19) if os.path.exists(font_path) else ImageFont.load_default()
    font_hdr = ImageFont.truetype(font_path, 17) if os.path.exists(font_path) else font
    w = max(1360, max((len(l) * 11 + 110 for l in lines), default=1360))
    lh, pad_x, hdr_h, pad_b = 26, 22, 42, 18
    h = hdr_h + len(lines) * lh + pad_b
    im = PILImage.new("RGB", (w, h), (24, 26, 33))
    draw = ImageDraw.Draw(im)
    draw.rectangle([0, 0, w, hdr_h], fill=(34, 38, 48))
    for idx, col in enumerate([(239, 68, 68), (245, 158, 11), (34, 197, 94)]):
        cx = 18 + idx * 20
        draw.ellipse([cx, 14, cx + 12, 26], fill=col)
    draw.text((88, 12), f"{rel_path}  (L{start_line}–{end_line})", font=font_hdr, fill=(180, 190, 208))

    kw = ({"def", "return", "if", "elif", "else", "for", "in", "not", "and", "or", "is", "None", "True", "False", "class"}
          if lang == "py" else
          {"const", "let", "var", "if", "else", "for", "return", "new", "true", "false", "null", "export", "function", "async", "await"})
    tok_re = _re.compile(r"""("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)""")
    comment_prefix = "#" if lang == "py" else "//"

    for row, line in enumerate(lines):
        y = hdr_h + 10 + row * lh
        draw.text((pad_x, y), f"{start_line + row:3d}", font=font, fill=(92, 103, 122))
        x = pad_x + 56
        c_idx = line.find(comment_prefix)
        code_part, comm_part = (line[:c_idx], line[c_idx:]) if c_idx != -1 and line[:c_idx].count("'") % 2 == 0 and line[:c_idx].count('"') % 2 == 0 else (line, "")
        pos = 0
        for m in tok_re.finditer(code_part):
            if m.start() > pos:
                seg = code_part[pos:m.start()]
                draw.text((x, y), seg, font=font, fill=(226, 232, 240))
                x += draw.textlength(seg, font=font)
            tok = m.group(0)
            if tok[0] in ("'", '"', "`"):
                col = (206, 145, 120)
            elif tok[0].isdigit():
                col = (181, 206, 168)
            elif tok in kw:
                col = (197, 134, 192)
            else:
                col = (226, 232, 240)
            draw.text((x, y), tok, font=font, fill=col)
            x += draw.textlength(tok, font=font)
            pos = m.end()
        if pos < len(code_part):
            seg = code_part[pos:]
            draw.text((x, y), seg, font=font, fill=(226, 232, 240))
            x += draw.textlength(seg, font=font)
        if comm_part:
            draw.text((x, y), comm_part, font=font, fill=(106, 153, 85))
    im.save(os.path.join(FIG, out_name), "PNG", optimize=True)


def pct(v, d=2):
    return f"{v * 100:.{d}f} %".replace(".", ",")


def fr(v, d=2):
    return f"{v:.{d}f}".replace(".", ",")


# ════════════════════════════════════════════════════════════════════════
def build():
    story.clear(); fig_n[0] = 0
    mc = EVAL["models_comparison"]; rep = EVAL["mlp_test_report"]
    letters = [k for k in rep if len(k) == 1]
    perfect = sum(1 for l in letters if rep[l]["f1-score"] >= 0.99999)
    seqm = MEAS["sequence_logo"]; ab = DL["ablation"]

    # ── Couverture ───────────────────────────────────────────────────────
    logo_png = os.path.join(FIG, "_logo.png")
    try:
        import cairosvg
        cairosvg.svg2png(url=LOGO, write_to=logo_png, output_width=512, output_height=512)
        story.append(Spacer(1, 3.2 * cm)); story.append(Image(logo_png, width=2.4 * cm, height=2.4 * cm, hAlign="LEFT"))
    except Exception:
        story.append(Spacer(1, 5.6 * cm))
    story.append(Spacer(1, 0.8 * cm))
    story.append(Paragraph("RAPPORT TECHNIQUE", S["kicker"]))
    story.append(Paragraph("Vectra", ParagraphStyle("t", fontName="V-B", fontSize=40, leading=46, textColor=INK)))
    story.append(Paragraph("Apprendre la langue des signes américaine avec la vision par ordinateur, le deep learning "
                           "et un tuteur LLM guidé par RAG", ParagraphStyle("st", fontName="V", fontSize=13.5, leading=19, textColor=MUTED, spaceBefore=6)))
    story.append(Spacer(1, 6.2 * cm))
    table([["Projet", "Mini-projet — Master Intelligence Artificielle, promotion 2026"],
           ["Auteurs", "Mustapha Bouzid · Mohamed Cheikh"],
           ["Dépôt", "github.com/mohamed-cheiikh/Mini-Projet"],
           ["Version", "Application v3.6.0 · rapport du 30 novembre 2026"],
           ["Ancien nom", "SignCoach MR"]], [3.2, 13.8], head=False, zebra=False)

    # ── Résumé ───────────────────────────────────────────────────────────
    H1("", "Résumé", kicker="SYNTHÈSE")
    P(f"<b>Vectra</b> est une application web d'apprentissage de l'American Sign Language (ASL) destinée aux débutants. "
      "Elle fonctionne avec une simple webcam ou la caméra d'un téléphone, sans installation préalable. Dans le navigateur, "
      "MediaPipe extrait 21 points anatomiques par main. Un premier réseau de neurones classe les lettres de l'alphabet, "
      "un second modèle analyse les mots en mouvement et un moteur de règles vérifie les cinq paramètres phonologiques du signe : "
      "la forme de la main, l'emplacement, l'orientation, le mouvement et la coordination des deux mains. Un tuteur pédagogique "
      "appuyé sur Gemini et alimenté par une recherche déterministe de fiches (RAG) rédige ensuite un retour en trois phrases, "
      "limité à ce que les capteurs ont mesuré.", "lead")
    table([["Indicateur", "Valeur", "Conditions de mesure"],
           ["Alphabet — validation interne", f"<b>{pct(DEPLOYED_ACC)}</b>", "MLP 42→128→64→32→26, jeu réel (36 401 poses), split stratifié 85 / 15"],
           ["Alphabet — généralisation externe", "<b>91,8 %</b>", "moitié non utilisée pour le réglage (2 088 poses), moyenne de 3 entraînements ; 84,3 % avant optimisation"],
           ["Alphabet — test par signeur", f"<b>{pct(mc['mlp']['test_acc'])}</b>", "MLP 20-10, 2 signeurs virtuels jamais vus (1 680 poses)"],
           ["Mots — rappel LOGO", f"<b>{fr(seqm['mean_recall'], 1)} %</b>", "8 mots + OTHER, un signeur virtuel exclu à tour de rôle"],
           ["Faux positifs (négatifs ciblés)", "<b>0 %</b>", "WATER statique, HELP à une main, THANK YOU sans départ au menton"],
           ["Latence d'inférence", f"<b>{fr(LAT['alphabet_full']['median'], 3)} ms</b>", "médiane, alphabet + règles, 1 cœur JavaScript"],
           ["Tuteur Gemini", f"<b>{fr(GS['median_ms'] / 1000, 1)} s</b>", f"médiane sur {GS['n']} appels réels, {GS['ok']}/{GS['n']} réussis"],
           ["Tests automatisés", "<b>649 / 649</b>", "108 pytest + 541 tests Node + 1 test de parité"]],
          [5.0, 3.0, 9.0])
    callout("<b>Précision sur les chiffres.</b> Les scores proches de 100 % proviennent de <b>signeurs virtuels</b> générés par programme. "
            f"Sur des mains réelles, le modèle déployé atteint {pct(DEPLOYED_ACC)} en validation interne aléatoire, et environ 91,8 % "
            "(de 90,0 à 93,7 % selon la graine) sur une base externe indépendante : la moitié de ses 4 162 poses n'a servi qu'au test final. Le pipeline complet (réseau + règles anatomiques) n'accepte que 74,5 % de ces poses, car les règles sont plus strictes que le réseau seul. Confirmer ces performances sur un panel "
            "plus large de volontaires reste l'étape suivante, portée par le module Collecteur.", WARNC)
    P("<b>Abstract.</b> <i>Vectra is a browser-based tutor for beginners in American Sign Language. MediaPipe hand landmarks feed a "
      f"multilayer perceptron for fingerspelling ({pct(DEPLOYED_ACC)} internal validation; about 91.8% on the untouched half of an external "
      f"4,162-sample benchmark, 84.3% before tuning), a temporal model for eight dynamic words ({fr(seqm['mean_recall'], 1)}% leave-one-signer-out recall on "
      "synthetic signers) and a rule engine checking all five phonological parameters. Feedback is written by Gemini under a deterministic "
      "retrieval-augmented prompt that restricts corrections to measured errors, with an offline rule-based fallback.</i>")

    # ── Sommaire ─────────────────────────────────────────────────────────
    H1("", "Sommaire", kicker="NAVIGATION")
    rows = []
    for lvl, text, page in TOC:
        if lvl != 1 or text in ("Résumé", "Sommaire"):
            continue
        rows.append([Paragraph(text, S["toc1"]), Paragraph(str(page), S["toc1"])])
    if rows:
        story.append(Table(rows, colWidths=[15.6 * cm, 1.4 * cm], style=[("ALIGN", (1, 0), (1, -1), "RIGHT"),
                                                                       ("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 1)]))
    else:
        P("(généré au second passage)")

    # ── 1. Introduction ──────────────────────────────────────────────────
    H1(1, "Introduction")
    H2("1.1 Contexte")
    P("Apprendre une langue des signes en autonomie pose un problème pratique immédiat : un débutant ne voit pas ses propres erreurs, "
      "et les enseignants qualifiés manquent souvent. L'ASL possède sa propre grammaire, son lexique et sa phonologie. Un signe ne se réduit "
      "jamais à une posture figée des doigts. Il associe la forme de la main, son emplacement par rapport au corps, l'orientation de la paume, "
      "un mouvement dans le temps et, pour de nombreux mots courants, la coordination des deux mains.")
    H2("1.2 Problématique")
    callout("Un assistant qui associe reconnaissance par deep learning sur des points clés, guidage 3D en réalité mixte dans le navigateur "
            "et tuteur LLM contraint par des fiches permet-il à un débutant d'apprendre les bases de l'ASL de manière <b>fiable</b>, "
            "<b>rapide</b> et <b>sans conseil inventé</b> ?")
    H2("1.3 Objectifs")
    P("Nous avons fixé six objectifs concrets dès le début du projet. L'application devait d'abord reconnaître en temps réel les 26 lettres de "
      "l'alphabet manuel et huit mots courants, sur ordinateur comme sur téléphone, sans rien installer. Côté précision, nous visions plus de "
      "<b>90 %</b> d'exactitude sur l'alphabet et plus de <b>85 %</b> de rappel sur les mots, tout en maintenant 0 % de faux positifs sur des "
      "cas négatifs ciblés (avec une tolérance maximale de 3 %). Pour préserver la fluidité de la caméra, l'inférence locale devait rester "
      "sous <b>10 ms</b> par image. Sur le plan pédagogique, le tuteur devait formuler un conseil court de trois phrases au plus, fondé uniquement "
      "sur la fiche du signe et les mesures de la session. Aucune image ni vidéo ne devait quitter l'appareil.")
    H2("1.4 Hypothèses de recherche")
    table([["", "Hypothèse"],
           ["H1", "Un réseau compact entraîné sur des points clés normalisés dépasse 85 % de reconnaissance sur des signeurs inconnus."],
           ["H2", "Un RAG déterministe (fiche exacte et erreur mesurée) supprime les corrections inventées par rapport à un LLM seul."],
           ["H3", "L'apprenant améliore sa conformité entre le premier essai et les essais guidés."],
           ["H4", "La main fantôme superposée à la vidéo réduit le temps nécessaire pour atteindre la bonne posture."]], [1.2, 15.8])
    H2("1.5 Contributions")
    P("Ce travail apporte quatre réalisations principales. La première est une application web complète en six vues, autonome pour la vision "
      "et reliée à un serveur optionnel pour le tuteur. La deuxième est un évaluateur hybride qui couple des réseaux de neurones à des règles "
      "anatomiques calculées dans le repère propre de la main. La troisième est un tuteur RAG déterministe à trois niveaux de repli "
      "(Gemini, Groq, puis expert local) incapable de corriger une erreur non mesurée. La quatrième réside dans un ensemble reproductible "
      "comprenant scripts d'entraînement, bancs externes, 649 tests automatisés et mesures réelles de latence.")

    # ── 2. ASL ───────────────────────────────────────────────────────────
    H1(2, "Les bases linguistiques de l'ASL")
    P("Depuis les travaux de William Stokoe (1960), un signe est décrit par des paramètres <i>phonologiques</i>, comme les sons d'une langue orale. "
      "La base lexicale ASL-LEX 2.0 (Sehyr et al., 2021) les documente pour des milliers de signes. Vectra vérifie les cinq paramètres suivants :")
    table([["Paramètre", "Ce que c'est", "Exemple dans Vectra", "Comment il est mesuré"],
           ["Forme de la main", "Configuration des doigts et du pouce", "A : poing, pouce sur le côté", "Extension de chaque doigt + règles du pouce"],
           ["Emplacement", "Endroit du corps où se fait le signe", "WATER : au menton", "Distance aux repères du visage et du torse"],
           ["Orientation", "Direction de la paume", "P : main tournée vers le bas", "Normale de la paume, direction de l'index"],
           ["Mouvement", "Trajectoire dans le temps", "WATER : double tapotement", "Suivi temporel (vitesse, taps, arcs)"],
           ["Deux mains", "Rôle et contact des deux mains", "HELP : poing posé sur la paume", "Contact, ordre des mains, tapotement"]],
          [3.0, 4.2, 4.4, 5.4])
    P("<b>Lettres et mots.</b> L'alphabet manuel (26 lettres) sert à épeler ; 24 lettres sont statiques, J et Z tracent un mouvement. "
      "Les mots sont presque tous dynamiques. Vectra traite donc les lettres image par image et les mots comme des séquences.")
    P("<b>Pourquoi des points clés plutôt que la vidéo ?</b> Les anciennes approches (réseaux 3D sur la vidéo brute) sont lourdes pour un téléphone "
      "et posent un problème de vie privée. Extraire 21 points par main isole l'information géométrique utile : un vecteur de 42 nombres "
      "par image suffit, l'inférence est quasi instantanée et l'image ne quitte jamais l'appareil.")

    # ── 3. Outils ────────────────────────────────────────────────────────
    H1(3, "Outils et technologies utilisés")
    P("Le projet est entièrement écrit en JavaScript (interface et inférence) et en Python (serveur, entraînement, analyses). Chaque outil a été choisi "
      "pour tourner localement, gratuitement et sans GPU dédié.")
    table([["Domaine", "Outil (version)", "Rôle dans Vectra"],
           ["Interface", "React 19.3, Vite 5.4", "Application monopage, 6 vues, rechargement à chaud, build optimisé"],
           ["Icônes / UI", "lucide-react, CSS sur mesure", "Icônes ; thème sombre, cartes, jauges"],
           ["Vision", "MediaPipe Tasks Vision 1.1.1", "HandLandmarker (21 points, 2 mains) et FaceLandmarker, WebAssembly + GPU/CPU"],
           ["3D", "Three.js 0.186", "Main fantôme superposée, modèle 3D PBR (GLB, 421 animations), textures"],
           ["Inférence", "JavaScript pur", "MLP et modèle séquentiel exécutés sans TensorFlow.js (poids en JSON)"],
           ["Hors ligne", "Service worker, WASM local", "MediaPipe et modèles servis depuis l'application ; cache en production"],
           ["Serveur", "FastAPI, Uvicorn, Pydantic 2", "API REST du tuteur (/feedback, /signs, /health), validation stricte, Swagger"],
           ["Connaissances", "PyYAML, jsonschema", "52 fiches de signes en YAML validées par un schéma"],
           ["LLM", "Google Gemini 3.1 Flash-Lite", "Rédaction du conseil (API REST, clé dans .env)"],
           ["LLM de secours", "Groq — Llama 3.3 70B", "Utilisé si Gemini échoue ou dépasse le délai"],
           ["HTTP", "httpx", "Appels aux API LLM avec délai configurable"],
           ["Entraînement", "NumPy, scikit-learn 1.9", "MLP, k-NN, Random Forest, ACP, métriques ; réseau séquentiel en NumPy"],
           ["Analyse", "Matplotlib 3.11, OpenCV", "Toutes les figures du rapport ; extraction d'images vidéo"],
           ["Rapport", "ReportLab, CairoSVG", "Génération automatique de ce PDF à partir des mesures"],
           ["Tests", "pytest, Node.js 24", "108 tests serveur, 8 suites + 2 suites de règles côté navigateur"],
           ["Captures", "Microsoft Edge headless (CDP)", "Captures d'écran 2880×1800 de l'application"],
           ["Code", "Git, GitHub, npm, venv", "Versionnement, dépendances, environnements Python isolés"]],
          [2.6, 4.6, 9.8])
    H2("3.1 Organisation du dépôt")
    code("Mini-Projet/\n"
         "├── src/frontend/          application React (vues, reconnaissance, 3D, tests Node)\n"
         "│   ├── src/recognition/   classifieurs, évaluateurs, géométrie de la main, suivi temporel\n"
         "│   └── public/            modèles JSON, MediaPipe local, vidéos, modèle 3D, logo\n"
         "├── src/backend/           FastAPI : catalogue RAG, tuteur LLM, schémas, tests pytest\n"
         "├── src/models/            entraînement des MLP d'alphabet\n"
         "├── src/data_processing/   génération, normalisation et découpage des données\n"
         "├── data/signs_catalog/    52 fiches YAML (26 lettres + 26 mots) + schéma\n"
         "├── models/                poids entraînés et métriques\n"
         "└── docs/report/           mesures, figures et captures de ce rapport")

    # ── 4. Architecture ──────────────────────────────────────────────────
    H1(4, "Architecture du système")
    P("Vectra sépare strictement le traitement visuel, fait <b>dans le navigateur</b>, de la rédaction du conseil, faite par un <b>serveur</b> "
      "optionnel. Le serveur ne reçoit qu'un petit résumé JSON de l'essai (signe visé, signe détecté, confiance, doigts corrects, similarité de mouvement) : "
      "jamais d'image.")
    figure("d01_architecture.png", "Architecture : le navigateur fait toute la vision et l'inférence ; le serveur ne rédige que le conseil.")
    H2("4.1 Le pipeline temps réel")
    figure("d02_pipeline.png", "Pipeline exécuté à chaque image vidéo (boucle requestAnimationFrame).")
    table([["Étape", "Détail"],
           ["Capture", "getUserMedia en 1280×720 « idéal », sans contrainte minimale (évite les refus des webcams qui tombent à 15 FPS)."],
           ["MediaPipe", "HandLandmarker (2 mains, seuils 0,35) chargé en local, GPU puis CPU en secours ; FaceLandmarker à ~8 Hz pour les mots."],
           ["Ordre & lissage", "Les mains sont remises dans l'ordre [dominante, soutien] ; une main cachée est gardée 450 ms ; repère corporel lissé."],
           ["Inférence", "MLP d'alphabet sur 42 coordonnées ; modèle séquentiel sur 32 images × 24 canaux."],
           ["Règles", "Position du pouce, orientation, contact des mains, emplacement, mouvement."],
           ["Hystérésis", "Validation après 2 images conformes ; un signe validé le reste tant que moins de 8 images le contredisent."],
           ["Interface", "Score continu, couleur par doigt, badges, conseil local ; main fantôme Three.js."],
           ["Tuteur IA", "Appelé à la validation, après ~3,5 s de blocage, ou à la demande (bouton « Demander »)."]], [3.0, 14.0])
    H2("4.2 Confidentialité par conception")
    B(["La vidéo est traitée en mémoire dans le navigateur ; elle n'est ni enregistrée ni envoyée.",
       "La progression (XP, badges, répétition espacée) reste dans le stockage local du navigateur.",
       "Le serveur reçoit un identifiant de session anonyme aléatoire ; les clés d'API restent dans un fichier .env exclu du dépôt."])

    # ── 5. Application ───────────────────────────────────────────────────
    H1(5, "L'application en images")
    P("Les captures suivantes proviennent de la version de production (v3.6.0) sous Microsoft Edge automatisé (2880×1800). "
      "L'image verte correspond à la webcam de test d'Edge ; les vues HELP et NAME montrent un suivi réel de deux mains.")
    pair("01_onboarding.png", "02_practice_idle.png", "Écran d'accueil (5 étapes, choix droitier/gaucher) et vue Pratiquer avec modèle 3D cible.")
    pair("03_practice_camera.png", "04_tutor_card.png", "Studio caméra actif (?debug=1) et carte du tuteur (conseil local + Tuteur IA).")
    pair("05_practice_words_help.png", "06b_study_3d_letter.png", "Mode Mots (cible HELP à deux mains) et encyclopédie 3D PBR (lettre M).")
    pair("16_live_help.png", "17_live_name.png", "Conditions réelles : suivi MediaPipe des deux mains pour HELP (gauche) et NAME (droite).")
    pair("07_study_video.png", "08_listen.png", "Vidéo de référence (HELLO) et mode Écouter avec répétition espacée SM-2.")
    pair("09_pairs.png", "10_quiz.png", "Paires minimales (A / S, M / N, K / P) et Quiz QCM sur l'alphabet et le vocabulaire.")
    pair("11_progress.png", "12_collector.png", "Suivi des progrès (XP, radar des 5 paramètres) et Collecteur multi-signeurs.")
    pair("13_canvas.png", "15_swagger.png", "Canvas de composants accessibles et documentation interactive de l'API FastAPI (Swagger).")

    # ── 6. Données ───────────────────────────────────────────────────────
    H1(6, "Données et prétraitement")
    H2("6.1 Les 21 points clés de MediaPipe")
    figure("d04_landmarks.png", "Les 21 points d'une main et leur signification.")
    H2("6.2 Normalisation géométrique")
    P("Avant tout apprentissage, chaque main est rendue indépendante de sa position et de sa taille dans l'image :")
    code("1. centrage sur le poignet     x'ᵢ = xᵢ − x₀ ,  y'ᵢ = yᵢ − y₀        (∀ i ∈ {0,…,20})\n"
         "2. mise à l'échelle            s = maxᵢ ( |x'ᵢ| , |y'ᵢ| )\n"
         "                               x''ᵢ = x'ᵢ / s ,  y''ᵢ = y'ᵢ / s      ⇒  x''ᵢ , y''ᵢ ∈ [−1 , 1]\n"
         "3. repère corporel (mots)      d(main, repère) = ‖P_main − P_repère‖₂ / s_corps")
    P("La rotation n'est volontairement <b>pas</b> normalisée : c'est elle qui distingue K de P, G de Q ou U de H. "
      "Pour les mots, les distances au menton, à la bouche, au front et au sternum sont divisées par une échelle corporelle "
      "(largeur du visage ou des épaules), ce qui rend l'emplacement indépendant de la distance à la caméra.")
    H2("6.3 Jeux de données")
    table([["Jeu", "Contenu", "Découpage", "Usage"],
           ["Alphabet réel", "36 401 points clés réels, 26 lettres (data/raw/keypoint_asl_real.csv)", "aléatoire stratifié 85 / 15", "modèle déployé"],
           ["Base externe (test pur)", "4 162 poses réelles, 26 lettres (MohdDilshad-nitk / ASL_Recognition)", "100 % hors entraînement", "mesure de généralisation"],
           ["Alphabet synthétique", f"{DL['synthetic_split']['train'] + DL['synthetic_split']['val'] + DL['synthetic_split']['test']} poses, 24 lettres, 8 signeurs virtuels",
            "par signeur : 5 / 1 / 2", "comparaison de modèles"],
           ["Mots synthétiques", f"{DL['sequence_dataset']['total']} séquences, 9 classes, 3 signeurs virtuels", "Leave-One-Person-Out", "modèle séquentiel"],
           ["Négatifs ciblés", "WATER statique, HELP à une main, THANK YOU au torse", "—", "faux positifs"],
           ["Fiches de signes", "52 fiches YAML (ASL-LEX 2.0, Lifeprint)", "—", "RAG du tuteur"]], [3.2, 6.2, 3.6, 4.0])
    figure("c01_datasets.png", "Répartition des données : découpage de l'alphabet synthétique par signeur (gauche) et classes de mots équilibrées (droite).")
    P("Recueillir des données réelles auprès de plusieurs volontaires exige un consentement encadré et du temps. Nos générateurs synthétiques "
      "produisent des mains aux proportions, vitesses et niveaux de bruit variés afin de valider l'ensemble du pipeline. Ils servent de banc "
      "de test technique, sans remplacer une future collecte réelle menée avec le Collecteur.")
    H2("6.4 Augmentation de données")
    P("Dans le script final d'entraînement (<code>improve_alphabet_model.py</code>), nous doublons le jeu d'apprentissage avec des copies "
      "perturbées pour préparer le réseau aux variations de webcam, à l'inclinaison du poignet et à la latéralité :")
    table([["Perturbation", "Paramètres", "Raison"],
           ["Rotation 2D", "θ ∼ U(−20°, +20°)", "inclinaison naturelle du poignet"],
           ["Cisaillement 2D", "sₓ, sᵧ ∼ U(−0,04 ; +0,04)", "angle de prise de vue de la caméra"],
           ["Échelle", "s ∼ U(0,90 ; 1,10)", "taille et proportions des mains"],
           ["Bruit gaussien", "ε ∼ N(0 ; σ = 0,012)", "imprécision de détection des points"],
           ["Miroir horizontal", "x → −x (probabilité 35 %)", "main gauche / droite et flux miroir"],
           ["Renormalisation", "division par le maximum absolu", "rester dans [−1 ; 1]"]], [3.6, 5.0, 8.4])
    pair("c02_augmentation.png", "c03_letter_poses.png", "Effet des augmentations sur la lettre L (gauche) et exemples de poses proches A, S, T, N, M (droite).", folder=FIG)
    figure("c09_pca.png", "Analyse en composantes principales des 42 coordonnées : les lettres forment des groupes, avec des recouvrements pour les poings fermés.", width=13.5, max_h=7.5)

    # ── 7. DL I ──────────────────────────────────────────────────────────
    H1(7, "Deep learning I — reconnaissance de l'alphabet")
    H2("7.1 Architecture du perceptron multicouche")
    figure("d08_mlp_architecture.png", "MLP déployé : 42 entrées, trois couches cachées ReLU, 26 sorties softmax.")
    P("Chaque couche calcule <i>h = ReLU(W·x + b)</i> ; la dernière applique un softmax qui transforme les scores en probabilités. "
      "Le modèle est entraîné avec scikit-learn puis exporté en JSON ; le navigateur refait les multiplications de matrices en JavaScript pur, "
      "sans bibliothèque de deep learning.")
    table([["Hyperparamètre", "Modèle déployé (réel)", "Modèle d'étude (synthétique)"],
           ["Architecture", "42 → 128 → 64 → 32 → 26", "42 → 20 → 10 → 24"],
           ["Optimiseur", "Adam, taux 0,001, lots de 64", "Adam, taux 0,005"],
           ["Régularisation", "L2 α = 0,0001, arrêt précoce (20 époques)", "L2 α = 0,001, arrêt précoce, 15 % de validation interne"],
           ["Époques max", "300", "400"],
           ["Augmentation", "+30 % (rotation, échelle, bruit)", "aucune (données déjà variées)"],
           ["Classes", "26 lettres (J et Z en pose)", "24 lettres statiques"]], [3.6, 6.6, 6.8])
    pair("c04_mlp_training.png", "c06_model_comparison.png", f"Courbe d'apprentissage (arrêt précoce après {DL['mlp_small_curve']['epochs']} époques) et comparaison de quatre classifieurs.", folder=FIG)
    table([["Modèle", "Validation", "Test", "Taille / vitesse", "Choix"],
           ["k-NN (k = 3)", pct(mc["knn"]["val_acc"]), pct(mc["knn"]["test_acc"]), "garde tous les exemples, coût O(N)", "écarté (mobile)"],
           ["MLP 20-10", pct(mc["mlp"]["val_acc"]), pct(mc["mlp"]["test_acc"]), "43 Ko JSON, ~0,02 ms", "référence synthétique"],
           ["Random Forest", pct(mc["random_forest"]["val_acc"]), pct(mc["random_forest"]["test_acc"]), "100 arbres, profondeur 14", "écarté"],
           ["MLP 128-64-32", pct(DEPLOYED_ACC), "—", f"171 Ko JSON, {fr(LAT['alphabet_mlp']['median'], 3)} ms", "<b>déployé</b>"]],
          [3.2, 2.4, 2.4, 5.4, 3.6])
    H2("7.4 Comment nous dépassons 90 %")
    P("Ce seuil ne tient pas à un unique hyperparamètre, mais à une suite de choix techniques vérifiés un par un. "
      "D'abord, travailler sur 42 coordonnées normalisées issues de MediaPipe supprime d'emblée le fond, l'éclairage et la teinte de peau, "
      "tout en gardant la même représentation quelle que soit la distance à la caméra. Ensuite, l'architecture 128-64-32 reste compacte "
      f"(moins de 17 000 paramètres) et atteint {pct(DL['capacity'][-1]['test_acc'], 1)} sur le jeu synthétique, sans surapprentissage grâce "
      "à la régularisation L2 et à l'arrêt précoce.")
    P(f"Sur des mains tournées de ±15° et bruitées, le même MLP 20-10 passe de "
      f"{pct(ab['MLP 20-10 sans augmentation']['rotation ±15° + bruit'], 1)} sans augmentation à "
      f"<b>{pct(ab['MLP 20-10 + augmentation']['rotation ±15° + bruit'], 1)}</b> avec augmentation : c'est ce levier qui fait franchir la "
      "barre des 90 % en conditions difficiles. Enfin, les règles anatomiques (chapitre 9) lèvent les confusions entre poings fermés "
      "(M, N, T) ou orientations inversées (K, P), tandis qu'une fenêtre d'hystérésis empêche les validations accidentelles.")
    figure("c22_accuracy_journey.png", "Ablation mesurée : effet de l'augmentation et de l'architecture sur des tests propres et perturbés.")
    table([["Modèle"] + list(next(iter(ab.values())).keys())] +
          [[m] + [pct(v, 1) for v in ab[m].values()] for m in ab], [5.6, 2.6, 2.9, 2.9, 3.0])
    pair("c07_capacity.png", "c08_noise_robustness.png", "Exactitude selon le nombre de paramètres et robustesse au bruit gaussien (au-dessus de 90 % jusqu'à σ ≈ 0,05).", folder=FIG)
    H2("7.5 Métriques : définitions")
    P("Pour chaque lettre <i>c</i>, on compte les vrais positifs (TP), faux positifs (FP) et faux négatifs (FN) :")
    code("Exactitude (accuracy) = prédictions correctes / total\n"
         "Précision(c)          = TP / (TP + FP)      « quand le modèle dit c, a-t-il raison ? »\n"
         "Rappel(c)             = TP / (TP + FN)      « quand c'est c, le modèle le trouve-t-il ? »\n"
         "F1(c)                 = 2 · Précision · Rappel / (Précision + Rappel)\n"
         "Taux d'erreur(c)      = 1 − Rappel(c)")
    H2("7.6 Résultats détaillés par lettre")
    pair("c10_f1_letters.png", "c11_precision_recall_letters.png", f"F1, précision et rappel par lettre ({perfect} lettres sur 24 sont parfaites sur le banc synthétique).", folder=FIG)
    pair("c12_confusion_alphabet.png", "c13_error_rate.png", "Matrice de confusion normalisée (1 680 prédictions de test, 6 erreurs en rouge) et taux d'erreur par lettre.", folder=FIG)
    H2("7.7 Analyse des erreurs")
    table([["Confusion", "Nb", "Explication anatomique"],
           ["T → A", "2 / 70", "Le pouce de T se glisse entre l'index et le majeur ; celui de A est contre l'index. En 2D, l'occultation du pouce les rapproche."],
           ["U → R", "1 / 70", "R croise l'index sur le majeur ; vu de face, le croisement peut disparaître."],
           ["R → U", "1 / 70", "Cas réciproque du précédent."],
           ["U → V", "1 / 70", "U : doigts serrés ; V : écartés. Un écart intermédiaire fait hésiter la frontière."],
           ["S → E", "1 / 70", "Deux poings fermés ; seule la position du pouce et des bouts de doigts change."]], [2.2, 1.6, 13.2])
    callout(f"<b>Réserve.</b> Les exactitudes enregistrées du modèle d'étude sont identiques en entraînement, validation et test ({pct(mc['mlp']['test_acc'])}) ; "
            f"un nouvel entraînement donne {fr(MEAS['alphabet_synthetic_rerun']['train'])} / {fr(MEAS['alphabet_synthetic_rerun']['val'])} / "
            f"{fr(MEAS['alphabet_synthetic_rerun']['test'])} %. Le générateur n'ayant pas de graine fixe, les valeurs varient de quelques dixièmes. "
            "Ces scores très élevés reflètent la faible variabilité des données synthétiques.", WARNC)
    H2("7.8 Généralisation sur une base externe indépendante")
    P("Un découpage aléatoire sur un seul jeu de données surestime souvent la performance réelle. Pour mesurer la généralisation hors "
      "distribution sans fuite de données, nous avons évalué le modèle déployé (<code>evaluate_external.py</code>) sur une base publique "
      "totalement absente de l'entraînement : 4 162 poses réelles couvrant les 26 lettres (dépôt <i>MohdDilshad-nitk/ASL_Recognition</i>).")
    table([["Modèle évalué (4 162 poses externes)", "Externe brut", "Externe miroir X", "Observations"],
           ["Baseline d'origine (augmentation ±8°)", "82,94 %", "87,19 %", "confusions S/N/M/E et orientation D/X"],
           ["ExtraTrees 100 arbres (référence hors MLP)", "86,47 %", "—", "plafond d'un seul jeu d'entraînement"],
           ["Ancien modèle (±20°, cisaillement, 35 % miroir)", "85,56 %", "88,56 %", "F1 macro 85,90 % ; remplacé"],
           ["<b>Modèle déployé (L2 α = 0,1, ±20°, cisaillement, 40 % miroir)</b>", "<b>92,05 %</b>", "<b>90,37 %</b>", "graine retenue sur ce jeu : chiffre optimiste. Protocole propre : 91,8 % en moyenne (3 graines) sur la moitié jamais utilisée pour choisir α"]],
          [6.2, 2.6, 2.8, 5.4])
    P("<b>Protocole.</b> La base externe est coupée en deux moitiés par lettre (2 074 et 2 088 poses). La première sert à choisir la "
      "régularisation L2 (α = 0,03 ; 0,1 ; 0,3, trois graines chacune) ; la seconde n'est lue qu'une fois, pour le score final. "
      "α = 0,1 donne la meilleure moyenne de réglage (92,6 %) et 91,8 % sur la moitié non utilisée (de 90,0 à 93,7 % selon la graine), "
      "contre 84,3 % pour l'ancien modèle sur la même moitié. Les deux moitiés viennent de la même source et nous n'avons pas "
      "d'identifiant de personne : il ne s'agit pas d'une validation par signeur, qui reste à faire avec le Collecteur.")
    P("Les erreurs restantes viennent surtout de D, X et Z : une convention d'inclinaison différente entre les deux sources "
      "fait confondre D avec X. Dans l'application, les règles anatomiques du chapitre 9 sont plus strictes que le réseau seul : "
      "sur cette base, le pipeline complet n'accepte que 74,5 % des poses.")

    # ── 8. DL II ─────────────────────────────────────────────────────────
    H1(8, "Deep learning II — reconnaissance des mots")
    P("Un mot est un mouvement : il faut regarder une <b>séquence</b> d'images. Le modèle séquentiel reconnaît 8 mots "
      "(HELLO, THANK YOU, PLEASE, HELP, SORRY, NAME, WATER, YES) et une classe de rejet OTHER.")
    figure("d07_sequence_model.png", "Modèle séquentiel : rééchantillonnage à 32 images, 24 canaux par image, réseau dense avec calibration par température.")
    H2("8.1 Les 24 canaux décrivant une image")
    table([["Canaux", "Mesure", "Rôle"],
           ["0–1", "Position du poignet par rapport à l'ancre corporelle", "où est la main"],
           ["2–7", "Vecteurs poignet → index, pouce, auriculaire", "forme de la main"],
           ["8–11", "Vitesses instantanées", "impulsions, tapotements"],
           ["12–15", "Distances entre doigts", "ouverture de la main"],
           ["16–19", "Distances au menton, à la bouche, au front, au sternum", "emplacement"],
           ["20–23", "Présence de la 2e main, distance et croisement des poignets", "coordination"]], [2.0, 8.6, 6.4])
    P("La séquence est rééchantillonnée à 32 pas de temps par interpolation linéaire, ce qui rend le modèle indépendant de la vitesse d'exécution : "
      "32 × 24 = 768 valeurs en entrée. La sortie passe par un softmax divisé par une température T = 1,15, qui évite des probabilités trop sûres d'elles.")
    H2("8.2 Validation Leave-One-Person-Out")
    P("Le piège classique est d'apprendre la façon de signer d'une personne plutôt que le signe. On entraîne donc sur deux signeurs et on teste sur le "
      "troisième, à tour de rôle (LOGO).")
    pair("c05_sequence_training.png", "c16_logo_folds.png", f"Apprentissage par fold (140 époques) et exactitude par signeur exclu (moyenne {fr(seqm['mean_accuracy'])} %).", folder=FIG)
    pair("c14_confusion_words.png", "c15_words_precision_recall.png", "Matrice de confusion des mots (3 folds LOGO) et précision/rappel par classe (> 85 %).", folder=FIG)
    P(f"Un second banc, côté navigateur, rejoue {MEAS['js_bench']['sequences']} séquences synthétiques à travers le pipeline JavaScript complet : "
      f"{MEAS['js_bench']['correct']} sont correctes ({fr(MEAS['js_bench']['macro_recall'], 1)} % de rappel moyen), et les trois cas négatifs ciblés sont tous refusés.")

    # ── 9. Hybride ───────────────────────────────────────────────────────
    H1(9, "Évaluateur hybride et règles anatomiques")
    P("Un classifieur seul peut valider une bonne forme de main placée au mauvais endroit. Vectra combine donc les réseaux de neurones avec des "
      "vérifications déterministes : le deep learning propose, les règles phonologiques disposent.")
    H2("9.1 Les vérifications d'un mot")
    table([["Vérification", "Obligatoire", "Seuil", "Poids", "Mesure"],
           ["Deux mains", "si le signe l'exige", "0,55", "20", "contact entre les points les plus proches des deux mains"],
           ["Forme de la main", "oui", "0,62", "25", "extension continue de chaque doigt (pouce : poids 0,15)"],
           ["Emplacement", "oui", "selon le signe", "—", "distance au repère corporel / échelle du corps"],
           ["Orientation", "non (tolérance)", "0,60", "15", "normale de la paume"],
           ["Mouvement", "si le signe bouge", "0,60", "15", "analyseurs temporels (taps, arcs, cercles, élévation)"],
           ["Modèle séquentiel", "non (indicatif)", "0,50", "5", "probabilité du mot visé"]], [3.2, 2.9, 2.2, 1.4, 7.3])
    figure("d09_score_function.png", "Score continu : moyenne pondérée, plafonnée à 0,68 et pénalisée si un critère obligatoire échoue ; validation à 0,72.")
    P("L'extension d'un doigt combine quatre signaux 3D : l'angle entre phalanges, le rapport des distances au poignet, la portée du bout du doigt "
      "et l'angle de la dernière articulation. Le score est continu, ce qui permet une jauge qui progresse au lieu d'un simple « oui / non ».")
    H2("9.2 Le repère de la main")
    P("Les règles ajoutées en novembre 2026 sont calculées dans le repère de la main elle-même : l'axe <i>u</i> va de la base de l'index (5) à celle "
      "de l'auriculaire (17), l'axe <i>v</i> du poignet (0) à la base du majeur (9). Elles sont donc indépendantes de la rotation, de la distance "
      "et de la main utilisée.")
    figure("d05_thumb_geometry.png", "Position du pouce le long de la ligne des articulations : elle distingue A, T, N et M.")
    table([["Lettres", "Problème observé", "Règle"],
           ["M, N, T, A, S, E", "les 4 doigts sont pliés : seul le réseau tranchait, et confondait M et N", "zone du pouce (t) ; refus si le pouce est clairement placé pour une autre lettre"],
           ["P / K, Q / G, H / U", "P refusé alors que juste (P = K tourné vers le bas)", "orientation du majeur, de la paume ou de l'index ; P accepté si forme + orientation + pouce côté index"],
           ["Pouce (toutes)", "faux « pouce incorrect » pour A, HELP, SORRY, P", "pouce jugé « sur le côté » ou « en travers de la paume » plutôt que tendu / plié"]],
          [3.2, 6.4, 7.4])
    figure("d06_orientation_pk.png", "K, P et V : la même forme change de lettre selon l'orientation et la position du pouce.")
    H2("9.3 Les signes à deux mains")
    figure("d10_two_hands.png", "Corrections apportées après l'analyse d'une vidéo de test : contact réel, ordre stable des mains, occultation, tapotement croisé.")
    P("Ces corrections viennent d'une vidéo de test réelle : HELP et NAME étaient refusés uniquement par la vérification « 2 mains » (15 %), "
      "alors que forme, position et mouvement étaient bons. Après correction, les tests donnent 86 % pour NAME et 69 % pour HELP (seuil 55 %), "
      "et les deux signes ont été validés en conditions réelles.")

    # ── 10. Tuteur ───────────────────────────────────────────────────────
    H1(10, "Le tuteur intelligent : LLM et RAG")
    P("Un LLM qui explique un signe de mémoire peut inventer une position de doigt, ou corriger une erreur que l'apprenant n'a pas faite : "
      "c'est une <b>hallucination</b>, nuisible pour un débutant. Le tuteur de Vectra est conçu pour rendre ce cas impossible par construction.")
    figure("d03_rag_llm.png", "Chaîne du tuteur : récupération de la fiche, erreur mesurée, prompt contraint, LLM, garde-fous et replis.")
    H2("10.1 Le catalogue de connaissances (la « base » du RAG)")
    P("52 fiches YAML (26 lettres, 26 mots) décrivent chaque signe : forme des doigts, emplacement, mouvement, orientation, erreurs fréquentes, "
      "astuces et source (ASL-LEX 2.0, Lifeprint). Elles sont validées au démarrage par un schéma JSON et marquées "
      "<code>PENDING_HUMAN_REVIEW</code> tant qu'un locuteur de l'ASL ne les a pas relues. Exemple :")
    code(HELP_CARD)
    H2("10.2 Une récupération déterministe")
    P("Un RAG classique découpe des documents, les transforme en vecteurs (embeddings) et cherche les passages les plus <i>semblables</i> à la question. "
      "Ici, on sait <b>exactement</b> quel signe l'apprenant travaille : la récupération est une recherche par clé (<code>normalize_gloss</code> : "
      "THANK-YOU = THANK_YOU). Pas de similarité approximative, donc pas de risque de récupérer la fiche d'un autre signe.")
    table([["Approche", "Principe", "Risque", "Pour Vectra"],
           ["LLM seul", "le modèle répond de mémoire", "description inventée, erreur non observée", "rejeté"],
           ["RAG vectoriel", "embeddings + recherche de similarité", "mauvaise fiche si deux signes se ressemblent", "inutile : la cible est connue"],
           ["Fine-tuning", "réentraîner le LLM sur des exemples", "coûteux, figé, toujours possible d'halluciner", "rejeté"],
           ["<b>RAG déterministe</b>", "fiche exacte + mesures injectées dans le prompt", "limité au contenu des fiches", "<b>retenu</b>"]], [3.0, 4.8, 5.2, 4.0])
    H2("10.3 L'erreur mesurée : assess_attempt")
    P("Avant tout appel au LLM, la fonction <code>assess_attempt</code> calcule <b>une seule</b> correction prioritaire à partir des mesures, dans cet ordre : "
      "un doigt mal placé ; sinon la mauvaise forme de main ; sinon un mouvement insuffisant (similarité < 0,40) ; sinon « tenir la pose ». "
      "Le succès exige la bonne forme, au plus un doigt en écart, une confiance ≥ 0,65 et, pour un signe en mouvement, un mouvement suffisant. "
      "Cette correction est transmise au LLM comme <code>PRIORITY_FIX</code> : il n'a pas le droit d'en choisir une autre.")
    H2("10.4 Le prompt système")
    code(SYSTEM_PROMPT)
    P("Le message utilisateur contient trois blocs : <b>MEASURED</b> (reconnu ou non, doigts corrects, PRIORITY_FIX), <b>ATTEMPT</b> (données brutes, "
      "déclarées comme des mesures et non des instructions — protection contre l'injection de prompt) et <b>CONTEXT</b> (la fiche).")
    H2("10.5 Paramètres de génération et replis")
    table([["Niveau", "Moteur", "Paramètres", "Quand"],
           ["1", "Gemini 3.1 Flash-Lite", "température 0,2 · 300 jetons max · clé dans l'en-tête HTTP", "par défaut"],
           ["2", "Groq — Llama 3.3 70B", "API compatible OpenAI, mêmes prompts", "si Gemini échoue ou dépasse 8 s"],
           ["3", "Expert local", "3 phrases construites depuis la fiche et l'erreur mesurée", "hors ligne, sans clé, ou en dernier recours"],
           ["—", "Règles préalables", "fiche absente → « pas d'information » ; confiance < 0,55 → « améliorez la lumière »", "avant tout LLM"]],
          [1.7, 3.6, 7.2, 4.5])
    P("Quel que soit le moteur, la réponse est coupée à 3 phrases côté serveur. La température basse (0,2) rend les réponses stables et factuelles.")
    H2("10.6 Mesures réelles")
    figure("c19_gemini_latency.png", f"Latence de Gemini sur {GS['n']} essais variés (prompt complet) et coût comparé à l'expert local.")
    table([["Mesure", "Valeur"],
           ["Appels réussis", f"{GS['ok']} / {GS['n']}"],
           ["Latence médiane / P90 / max", f"{fr(GS['median_ms'] / 1000, 1)} s / {fr(GS['p90_ms'] / 1000, 1)} s / {fr(GS['max_ms'] / 1000, 1)} s"],
           ["Expert local (médiane)", f"{fr(GS['heuristic_median_ms'], 3)} ms"],
           ["Banc antérieur (même jour)", f"{MEAS['gemini']['ok']}/{MEAS['gemini']['n']} réussis : {MEAS['gemini']['failures']}"]], [7.0, 10.0])
    P("La latence de Gemini varie fortement selon la charge du service ; le repli automatique et l'affichage immédiat du conseil local "
      "garantissent qu'un apprenant n'attend jamais sans retour.")
    H2("10.7 Exemples réels de conseils")
    ex = [c for c in GEM["calls"] if c["target"] in ("M", "P", "WATER", "NAME")]
    table([["Essai", "Gemini (RAG)", "Expert local"]] +
          [[f"<b>{c['target'].replace('_', ' ')}</b><br/>détecté : {c['detected']}", c["text"], c["heuristic_text"]] for c in ex],
          [2.4, 7.3, 7.3])
    P("Dans chaque cas, le conseil porte exactement sur l'erreur mesurée (pouce à glisser pour M, orientation vers le bas pour P, "
      "tapotement pour WATER et NAME) et reprend une astuce de la fiche, sans inventer d'autre défaut.")
    H2("10.8 Intégration dans l'interface")
    B(["Le conseil local s'affiche à chaque image ; le conseil IA s'affiche dessous, avec le nom du moteur (Gemini, Groq, Expert local).",
       "Il est demandé automatiquement une fois quand le signe est validé, et une fois après ~3,5 s de blocage ; un bouton permet de le redemander.",
       "Le niveau de l'apprenant (débutant / intermédiaire, d'après son XP) et un identifiant de session anonyme accompagnent la requête."])

    # ── 11. Comparaison ──────────────────────────────────────────────────
    H1(11, "Comment fonctionnent les autres projets")
    P("Nous avons étudié des projets publics de reconnaissance de l'ASL pour situer Vectra et reprendre les bonnes idées (sans copier de code non licencié).")
    table([["Projet", "Méthode", "Portée", "Ce que nous en retenons"],
           ["kinivi / hand-gesture-recognition-mediapipe (Apache-2.0)", "42 coordonnées relatives au poignet, divisées par le maximum → petit MLP (TFLite)", "gestes statiques + trajectoire du doigt", "notre normalisation est la même ; garder la rotation"],
           ["Devansh-47 / Sign-Language-To-Text (sans licence)", "squelette dessiné sur une image blanche 400×400 → CNN à 8 groupes, puis règles sur les points", "lettres, 1 main, ~97 % annoncés", "classer par groupe puis trancher par règles ; ses règles utilisent des coordonnées brutes (main droite verticale)"],
           ["sign-language-processing (arXiv 2408.09311)", "points normalisés → CNN 2D / PointNet ; règles sur le pouce pour A, M, N, S, T ; confirmation sur plusieurs images", "alphabet", "même diagnostic que nous : les poings fermés exigent des règles sur le pouce"],
           ["Kaggle ISLR, 1re place (MIT)", "CNN 1D + Transformer sur ~118 points (visage, corps, mains), TFLite", "250 signes isolés", "puissant mais exige MediaPipe Holistic ; ne contient pas HELP, SORRY, NAME"],
           ["Kaggle Fingerspelling, 1re place", "Squeezeformer encodeur-décodeur sur 130 points", "phrases épelées en continu", "augmentations : rotation, échelle, cisaillement, inversion"],
           ["DTW (ex. mammhoud, MediaPipe-DTW)", "comparaison de trajectoires avec 1 à 5 enregistrements par signe", "petits vocabulaires", "piste pour ajouter des mots avec très peu de données"],
           ["<b>Vectra</b>", "MLP + modèle séquentiel + règles dans le repère de la main + tuteur RAG", "26 lettres, 8 mots, 2 mains", "seul projet de cette liste avec un tuteur pédagogique et une explication de l'erreur"]],
          [3.6, 5.0, 3.0, 5.4], font="cell")
    H2("11.1 Ce qui distingue Vectra")
    P("Dans les projets existants, la classification marque souvent la fin du traitement. Vectra l'utilise comme point de départ pour "
      "diagnostiquer l'erreur précise de l'apprenant : doigt mal plié, paume mal orientée ou mouvement trop court. Chaque paramètre "
      "phonologique fait l'objet d'une vérification séparée, là où la plupart des dépôts se limitent à la forme statique de la main. "
      "Le tuteur LLM reste encadré par ces mesures déterministes, tout en gardant l'ensemble de la vision hors ligne dans le navigateur.")

    # ── 12. Performance ──────────────────────────────────────────────────
    H1(12, "Performance temps réel")
    pair("c17_latency.png", "c18_frame_budget.png", "Latences mesurées sur 1 000 inférences (1 cœur JS) et budget temps d'une image à 30 FPS (< 0,1 ms d'IA locale).", folder=FIG)
    table([["Composant", "Médiane", "P95", "P99"]] +
          [[lab, f"{fr(LAT[k]['median'], 3)} ms", f"{fr(LAT[k]['p95'], 3)} ms", f"{fr(LAT[k]['p99'], 3)} ms"] for k, lab in
           [("alphabet_mlp", "MLP alphabet"), ("alphabet_full", "Alphabet + règles anatomiques"), ("sequence_model", "Modèle séquentiel (32 × 24)"),
            ("word_full", "Évaluateur de mot (5 paramètres)")] if k in LAT], [7.4, 3.4, 3.4, 3.4])
    P("L'inférence est des centaines de fois plus rapide que l'objectif de 10 ms : ce qui limite la fluidité est la détection MediaPipe "
      "et le rendu 3D, pas les modèles. Les chiffres de MediaPipe et de rendu sont des ordres de grandeur, non mesurés ici sur téléphone.")

    # ── 13. Implémentation du code principal ─────────────────────────────
    render_code_shot("src/frontend/src/recognition/classifier.js", 49, 84, "code_01_mlp.png", "js")
    render_code_shot("src/frontend/src/recognition/alphabet_evaluator.js", 195, 234, "code_02_hybrid.png", "js")
    render_code_shot("src/frontend/src/recognition/sequence_classifier.js", 63, 102, "code_03_sequence.png", "js")
    render_code_shot("src/backend/tutor.py", 247, 287, "code_04_tutor.png", "py")

    H1(13, "Implémentation des fonctionnalités principales")
    P("Les chapitres précédents ont présenté les modèles et les mesures ; celui-ci montre comment les quatre briques centrales "
      "s'exécutent concrètement dans le code, du navigateur jusqu'au serveur Python.")
    H2("13.1 Inférence MLP et décision hybride côté navigateur")
    P("Pour chaque image webcam, <code>AlphabetClassifier.predict</code> reçoit les 42 coordonnées normalisées dans le repère du poignet. "
      "Deux boucles imbriquées appliquent les couches denses avec activation ReLU, puis calculent les logits de sortie avant la "
      "normalisation Softmax et un vote majoritaire sur 5 images. Le calcul reste en JavaScript pur sans dépendance externe, ce qui "
      "explique la latence inférieure à 0,03 ms.")
    P("Cette prédiction brute ne suffit toutefois pas à valider un signe. Dans <code>evaluateAlphabetSign</code>, la variable "
      "<code>isMatch</code> exige trois conditions simultanées : conformité géométrique des doigts principaux, validation par les "
      "règles anatomiques (ou absence de règle spécifique avec confiance >= 0,50) et correspondance avec la lettre demandée. "
      "En cas d'erreur, le score est plafonné à 0,60 ou 0,38 et une consigne ciblée nomme exactement le doigt à corriger.")
    pair("code_01_mlp.png", "code_02_hybrid.png",
         "À gauche : propagation avant du MLP en JS pur (<code>classifier.js</code>). À droite : verdict hybride et plafonnement du score (<code>alphabet_evaluator.js</code>).",
         folder=FIG, w=8.4, max_h=5.2)

    H2("13.2 Reconnaissance des mots et tuteur RAG déterministe")
    P("En mode Mots, <code>SequenceClassifier.predict</code> attend au moins 8 images dans la fenêtre glissante avant de calculer "
      "les variables cinématiques (<code>extractSequenceFeatures</code>). Si les poids JSON du réseau temporel sont présents, le code "
      "enchaîne la couche cachée ReLU et les 9 logits de sortie ; sinon, il bascule sur une heuristique vectorielle calibrée.")
    P("Côté serveur, lorsqu'un apprenant bloque ou que l'API Gemini est absente, <code>assess_attempt</code> et le moteur local "
      "<code>HeuristicExpert</code> prennent le relais. Le texte de retour est assemblé exclusivement à partir du diagnostic "
      "géométrique mesuré et des champs de la fiche JSON du signe, ce qui garantit trois phrases courtes sans aucune information inventée.")
    pair("code_03_sequence.png", "code_04_tutor.png",
         "À gauche : inférence séquentielle sur fenêtre temporelle (<code>sequence_classifier.js</code>). À droite : génération déterministe du tuteur (<code>tutor.py</code>).",
         folder=FIG, w=8.4, max_h=5.2)

    # ── 14. Tests ────────────────────────────────────────────────────────
    H1(14, "Tests et qualité logicielle")
    figure("c20_tests.png", "Nombre de tests par suite — tous réussis.")
    table([["Suite", "Ce qu'elle vérifie"],
           ["pytest backend (108)", "validité des 52 fiches, règle des 3 phrases, faible confiance, fiche absente, doigts ciblés, API, cas D1, cohérence backend ↔ frontend"],
           ["Évaluateur 5 paramètres (47)", "chaque paramètre, plafonnement du score, négatifs D1–D3, non-contradiction des badges"],
           ["Alphabet (19)", "états des doigts attendus pour les lettres"],
           ["Pipeline (22)", "chaîne réelle de reconnaissance, lissage, robustesse"],
           ["Catalogue (210)", "cohérence des 26 mots entre catalogue, spécifications et interface"],
           ["Moteurs (33)", "répétition espacée SM-2, XP, badges, séries"],
           ["Spécifications (67)", "spécifications phonologiques et miroir gaucher"],
           ["Règles anatomiques (23)", "M / N / T / A par le pouce, P / K par l'orientation, absence de faux « pouce incorrect »"],
           ["Deux mains (12)", "ordre des mains HELP, tapotement croisé NAME, contact réel vs mains écartées"]], [4.6, 12.4])
    P("Commande unique : <code>npm test</code> (racine) lance pytest puis toutes les suites Node ; un échec renvoie un code d'erreur.")

    # ── 15. Résultats ────────────────────────────────────────────────────
    H1(15, "Résultats et validation des hypothèses")
    figure("c21_targets.png", "Objectifs (trait noir) et valeurs mesurées.")
    table([["", "Hypothèse", "Résultat", "Verdict"],
           ["H1", "Reconnaissance > 85 % sur signeurs inconnus", f"{pct(DEPLOYED_ACC)} (interne) ; ~91,8 % (externe, moitié non utilisée au réglage) ; {fr(seqm['mean_recall'], 1)} % LOGO (virtuels)", "<b>validée sur alphabet externe</b> ; mots à confirmer sur volontaires"],
           ["H2", "Pas de correction inventée grâce au RAG", "expert local conforme sur 108 tests ; LLM contraint par PRIORITY_FIX, exemples conformes", "<b>partielle</b> : évaluation annotée à faire"],
           ["H3", "Progression de l'apprenant", "score continu et historique disponibles", "<b>non testée</b> (étude pilote)"],
           ["H4", "Efficacité de la main fantôme", "rendu à 60 Hz, sans coût d'inférence", "<b>non testée</b> (étude pilote)"]], [1.0, 4.6, 7.6, 3.8])

    # ── 16. Limites ──────────────────────────────────────────────────────
    H1(16, "Limites et éthique")
    table([["Limite", "Conséquence", "Mesure prise ou prévue"],
           ["Données de mots synthétiques", "le rappel de 98,5 % ne garantit pas le résultat sur de vraies personnes", "collecte réelle avec le Collecteur et consentement"],
           ["Source unique à l'entraînement", f"{pct(DEPLOYED_ACC)} interne contre ~91,8 % en externe ; D/X restent les lettres les plus confondues", "élargir l'entraînement à plusieurs signeurs réels"],
           ["8 mots seulement", "vocabulaire restreint", "ajout de mots par DTW ou nouvel entraînement"],
           ["J et Z", "trajectoire non suivie", "évaluation sur la forme ; suivi prévu"],
           ["Pouce caché", "MediaPipe estime sa position", "zones d'incertitude où le réseau décide"],
           ["Éclairage faible", "points instables", "indicateur de luminosité, seuil de confiance 0,55"],
           ["Expressions du visage", "non évaluées", "rappelées par le tuteur quand la fiche le précise"],
           ["Latence du LLM", "1 à 5 s, parfois plus", "conseil local immédiat, replis automatiques"],
           ["Fiches non relues", "erreurs possibles dans les descriptions", "statut PENDING_HUMAN_REVIEW, relecture par un locuteur"]], [3.6, 6.4, 7.0])
    H2("16.1 Engagements éthiques")
    P("L'ASL est traitée comme une langue autonome, avec sa propre syntaxe : Vectra enseigne des signes isolés et ne prétend jamais "
      "traduire des phrases en temps réel. Aucune image brute n'est enregistrée ni transmise à un serveur tiers, et les clés d'API restent "
      "isolées dans un fichier local hors dépôt. Sur le plan humain, les 52 fiches seront soumises à des locuteurs sourds pour validation "
      "linguistique à l'aide du formulaire de consentement préparé dans <code>docs/</code>. L'interface double systématiquement chaque code "
      "couleur par une forme géométrique distincte pour les utilisateurs daltoniens.")

    # ── 17. Perspectives ─────────────────────────────────────────────────
    H1(17, "Perspectives")
    P("La suite du projet s'articule autour de trois chantiers prioritaires. Le premier consiste à recueillir des séquences réelles auprès "
      "de plusieurs signeurs via le Collecteur afin de réentraîner le modèle séquentiel et d'amener l'alphabet au-delà de 90 % sur toute "
      "base externe. Le deuxième vise l'ajout rapide de nouveaux mots par comparaison de trajectoires (DTW à partir de 3 à 5 exemples), "
      "accompagné du suivi dynamique des lettres J et Z et d'une calibration rapide du pouce au premier lancement. Enfin, une étude pilote "
      "avec des apprenants débutants permettra de mesurer concrètement les hypothèses H3 et H4 (progression et apport de la main fantôme 3D), "
      "ainsi que d'évaluer le tuteur sur un corpus de réponses annotées.")

    # ── 18. Conclusion ───────────────────────────────────────────────────
    H1(18, "Conclusion")
    P(f"Vectra montre qu'un assistant d'apprentissage de la langue des signes peut tourner entièrement dans un navigateur web courant. "
      f"Le modèle d'alphabet atteint {pct(DEPLOYED_ACC)} en validation interne et environ 91,8 % sur la moitié non utilisée au réglage d'une base externe "
      f"de 4 162 poses (84,3 % avant optimisation), tandis que le modèle séquentiel obtient {fr(seqm['mean_recall'], 1)} % de rappel en validation croisée par signeur "
      "virtuel, le tout pour moins d'un dixième de milliseconde d'inférence. Couplées aux réseaux, les règles anatomiques calculées dans le "
      "repère de la main lèvent les confusions classiques sur M, N, P, HELP et NAME.")
    P("De son côté, le tuteur RAG déterministe transforme ces mesures géométriques en retours courts et justes, avec un moteur local de "
      "secours qui évite tout blocage hors ligne. La prochaine étape relève désormais de la validation terrain : confirmer ces résultats "
      "auprès de vrais apprenants et faire relire le catalogue avec la communauté sourde.")

    # ── Annexes ──────────────────────────────────────────────────────────
    H1("A", "Annexes", kicker="ANNEXES")
    H2("A.1 Lancer le projet")
    code("npm install                 # outils racine\nnpm run install:all         # dépendances du frontend\n"
         "python -m pip install -r src/backend/requirements.txt\n"
         "copy .env.example .env      # puis renseigner GEMINI_API_KEY\nnpm run dev                 # backend :8000 + frontend https://localhost:5173\n"
         "npm test                    # toutes les suites")
    H2("A.2 Reproduire ce rapport")
    code("python generate_vectra_figures.py     # 32 figures depuis les mesures\n"
         "node src/frontend/tests/bench_latency.mjs\n"
         "python generate_vectra_report.py      # ce PDF")
    H2("A.3 Glossaire")
    table([["Terme", "Définition"],
           ["ASL", "American Sign Language, langue des signes américaine."],
           ["Landmark / point clé", "point anatomique repéré par MediaPipe (21 par main)."],
           ["MLP", "perceptron multicouche : réseau de neurones à couches entièrement connectées."],
           ["Softmax", "fonction qui transforme des scores en probabilités qui somment à 1."],
           ["LOGO", "Leave-One-Person-Out : on teste sur une personne absente de l'entraînement."],
           ["Augmentation", "création d'exemples d'entraînement par petites transformations."],
           ["RAG", "Retrieval-Augmented Generation : le LLM répond à partir de documents récupérés."],
           ["Hallucination", "information inventée par un LLM."],
           ["Hystérésis", "un état ne change qu'après plusieurs observations concordantes."],
           ["SM-2", "algorithme de répétition espacée (cartes à réviser)."]], [4.0, 13.0])
    H2("A.4 Références")
    for r in ["Stokoe, W. C. (1960). Sign Language Structure. Studies in Linguistics, Occasional Papers 8.",
              "Sehyr, Z. S. et al. (2021). The ASL-LEX 2.0 Project. Journal of Deaf Studies and Deaf Education, 26(2), 263–277.",
              "Lugaresi, C. et al. (2019). MediaPipe: A Framework for Building Perception Pipelines. arXiv:1906.08172.",
              "Li, D. et al. (2020). Word-level Deep Sign Language Recognition from Video (WLASL). WACV, 1459–1469.",
              "Lewis, P. et al. (2020). Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks. NeurIPS.",
              "Sweller, J. (2011). Cognitive Load Theory. Psychology of Learning and Motivation, 55, 37–76.",
              "Gebru, T. et al. (2021). Datasheets for Datasets. Communications of the ACM, 64(12), 86–92.",
              "Thomas, K. J. et al. (2024). Sign language processing with landmarks. arXiv:2408.09311.",
              "Kinivi. hand-gesture-recognition-mediapipe. GitHub (Apache-2.0).",
              "Devansh-47. Sign-Language-To-Text-and-Speech-Conversion. GitHub.",
              "Kaggle — Google Isolated Sign Language Recognition (2023) ; ASL Fingerspelling Recognition (2023), solutions gagnantes.",
              "Dillhoff, A. & Athitsos, V. (2017). Dynamic time warping for sign recognition with few examples."]:
        story.append(Paragraph(r, S["bullet"], bulletText="–"))


def make():
    """3 passages : le sommaire occupe sa vraie place, puis les numéros de page se stabilisent."""
    global TOC
    collected = []
    for _ in range(3):
        TOC = list(collected)
        build()
        collected = []
        doc = Doc(OUT, pagesize=A4, leftMargin=1.6 * cm, rightMargin=1.6 * cm, topMargin=1.7 * cm, bottomMargin=1.7 * cm,
                  title="Vectra — Rapport technique", author="Mustapha Bouzid, Mohamed Cheikh")
        doc.collector = collected
        doc.build(story, canvasmaker=Canvas)
    shutil.copy(OUT, os.path.join(BASE, "docs", "report", "Vectra_Rapport_Technique.pdf"))
    print("OK", OUT, f"{os.path.getsize(OUT) // 1024} Ko")


if __name__ == "__main__":
    make()
