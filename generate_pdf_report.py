"""
SignCoach MR — Script de Génération du Rapport PDF Académique & Professionnel.
Formaté selon les normes de publication de recherche / mémoire de Master.
Sans aucun emoji, design minimaliste haut de gamme, typographie soignée.
"""

import json
import os
import sys
import matplotlib
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm, mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, KeepTogether, PageBreak, HRFlowable
)
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.fonts import addMapping

# ── Chemins ─────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# Figures régénérées depuis les métriques du dépôt : python generate_report_charts.py
CHARTS_DIR = os.path.join(BASE_DIR, "docs", "report", "charts")
OUTPUT_PDF = os.path.join(BASE_DIR, "SignCoach_MR_Rapport_Expert.pdf")
MEASURED = json.load(open(os.path.join(BASE_DIR, "docs", "report", "measured_metrics.json"), encoding="utf-8"))

# ── Police Unicode intégrée (DejaVu, fournie avec matplotlib) ───────────────
# Helvetica (police PDF standard) ne contient pas ∈ ≤ → ‖ ∑ ∏ : ils disparaissaient du PDF.
_FONT_DIR = os.path.join(os.path.dirname(matplotlib.__file__), "mpl-data", "fonts", "ttf")
for _name, _file in [("DejaVuSans", "DejaVuSans.ttf"), ("DejaVuSans-Bold", "DejaVuSans-Bold.ttf"),
                     ("DejaVuSans-Oblique", "DejaVuSans-Oblique.ttf"), ("DejaVuSans-BoldOblique", "DejaVuSans-BoldOblique.ttf")]:
    pdfmetrics.registerFont(TTFont(_name, os.path.join(_FONT_DIR, _file)))
addMapping("DejaVuSans", 0, 0, "DejaVuSans")
addMapping("DejaVuSans", 1, 0, "DejaVuSans-Bold")
addMapping("DejaVuSans", 0, 1, "DejaVuSans-Oblique")
addMapping("DejaVuSans", 1, 1, "DejaVuSans-BoldOblique")

# Numéros de page des sections, remplis au 1er passage (table des matières exacte)
SECTION_PAGES = {}


class ReportDoc(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        style = getattr(flowable, "style", None)
        if style is not None and style.name == "Heading1_Custom":
            text = flowable.getPlainText()
            num = text.split(".")[0].strip()
            if num.isdigit():
                SECTION_PAGES.setdefault(int(num), self.page)

# ── Palette de Couleurs Minimaliste & Académique ─────────────────────────
PRIMARY = colors.HexColor('#0f172a')     # Slate 900 (Titres majeurs)
SECONDARY = colors.HexColor('#1e3a8a')   # Blue 900 (Sous-titres, accents)
ACCENT = colors.HexColor('#2563eb')      # Blue 600 (Éléments d'accent)
TEXT_DARK = colors.HexColor('#1f2937')   # Gray 800 (Corps de texte)
TEXT_MUTED = colors.HexColor('#4b5563')  # Gray 600 (Légendes, métadonnées)
BORDER_COLOR = colors.HexColor('#cbd5e1')# Gray 300 (Lignes de séparation)
BG_LIGHT = colors.HexColor('#f8fafc')    # Gray 50 (Fonds de tableau)
BG_ALT = colors.HexColor('#f1f5f9')      # Gray 100 (Alternance)
SUCCESS = colors.HexColor('#047857')     # Emerald 700 (Validations)

# ── Canvas Numéroté Professionnel (Page X sur Y) ─────────────────────────
class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super(NumberedCanvas, self).__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super(NumberedCanvas, self).showPage()
        super(NumberedCanvas, self).save()

    def draw_page_decorations(self, page_count):
        if self._pageNumber == 1:
            # Page de couverture : aucun en-tête ni pied de page
            return

        self.saveState()
        self.setFont("DejaVuSans", 8)
        self.setFillColor(TEXT_MUTED)

        # En-tête courant (Running Header)
        self.drawString(2.0 * cm, 28.3 * cm, "SignCoach MR — Rapport Technique de Recherche & Conception")
        self.drawRightString(19.0 * cm, 28.3 * cm, "Master Intelligence Artificielle")
        self.setStrokeColor(BORDER_COLOR)
        self.setLineWidth(0.5)
        self.line(2.0 * cm, 28.1 * cm, 19.0 * cm, 28.1 * cm)

        # Pied de page (Running Footer)
        self.line(2.0 * cm, 1.8 * cm, 19.0 * cm, 1.8 * cm)
        self.drawString(2.0 * cm, 1.4 * cm, "Usage académique — Master Intelligence Artificielle 2026")
        page_str = f"Page {self._pageNumber} sur {page_count}"
        self.drawRightString(19.0 * cm, 1.4 * cm, page_str)
        self.restoreState()


def create_report():
    doc = ReportDoc(
        OUTPUT_PDF,
        pagesize=A4,
        leftMargin=2.0 * cm,
        rightMargin=2.0 * cm,
        topMargin=2.5 * cm,
        bottomMargin=2.2 * cm
    )

    styles = getSampleStyleSheet()

    # ── Typographie sur mesure ──────────────────────────────────────────
    body = ParagraphStyle(
        'FormalBody',
        parent=styles['Normal'],
        fontName='DejaVuSans',
        fontSize=9.5,
        leading=14.5,
        textColor=TEXT_DARK,
        alignment=4, # Justifié
        spaceAfter=7
    )

    body_lead = ParagraphStyle(
        'FormalBodyLead',
        parent=body,
        fontSize=10,
        leading=15,
        textColor=PRIMARY
    )

    title_cover = ParagraphStyle(
        'CoverTitle',
        fontName='DejaVuSans-Bold',
        fontSize=26,
        leading=32,
        textColor=PRIMARY,
        alignment=0,
        spaceAfter=10
    )

    subtitle_cover = ParagraphStyle(
        'CoverSubtitle',
        fontName='DejaVuSans',
        fontSize=12,
        leading=17,
        textColor=SECONDARY,
        alignment=0,
        spaceAfter=25
    )

    h1 = ParagraphStyle(
        'Heading1_Custom',
        fontName='DejaVuSans-Bold',
        fontSize=16,
        leading=20,
        textColor=PRIMARY,
        spaceBefore=16,
        spaceAfter=8,
        keepWithNext=True
    )

    h2 = ParagraphStyle(
        'Heading2_Custom',
        fontName='DejaVuSans-Bold',
        fontSize=12,
        leading=16,
        textColor=SECONDARY,
        spaceBefore=12,
        spaceAfter=6,
        keepWithNext=True
    )

    h3 = ParagraphStyle(
        'Heading3_Custom',
        fontName='DejaVuSans-Bold',
        fontSize=10,
        leading=14,
        textColor=TEXT_DARK,
        spaceBefore=9,
        spaceAfter=4,
        keepWithNext=True
    )

    caption = ParagraphStyle(
        'FigureCaption',
        fontName='DejaVuSans-Oblique',
        fontSize=8,
        leading=11,
        textColor=TEXT_MUTED,
        alignment=1, # Centré
        spaceBefore=4,
        spaceAfter=10
    )

    table_cell = ParagraphStyle(
        'TableCell',
        fontName='DejaVuSans',
        fontSize=8,
        leading=11,
        textColor=TEXT_DARK
    )

    table_header = ParagraphStyle(
        'TableHeader',
        fontName='DejaVuSans-Bold',
        fontSize=8,
        leading=11,
        textColor=colors.white
    )

    callout = ParagraphStyle(
        'CalloutText',
        fontName='DejaVuSans-Oblique',
        fontSize=8.5,
        leading=13,
        textColor=PRIMARY
    )

    story = []

    # ═══════════════════════════════════════════════════════════════════════
    # PAGE DE COUVERTURE ÉPURÉE ET PROFESSIONNELLE
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Spacer(1, 2.5 * cm))
    story.append(Paragraph("RAPPORT DE RECHERCHE & CONCEPTION TECHNIQUE", ParagraphStyle('CoverPre', fontName='DejaVuSans-Bold', fontSize=9, textColor=ACCENT, spaceAfter=8)))
    story.append(HRFlowable(width="100%", thickness=2, color=ACCENT, spaceAfter=20))
    
    story.append(Paragraph("SignCoach MR : Assistant Tuteur de Langue des Signes en Réalité Mixte Mobile", title_cover))
    story.append(Paragraph("Architecture Hybride de Vision par Ordinateur, Modèles de Deep Learning sur Landmarks, Évaluation Phonologique Multidimensionnelle et Guidance Pédagogique par Modèle de Langage (LLM/RAG)", subtitle_cover))
    
    story.append(Spacer(1, 4 * cm))

    # Bloc métadonnées
    meta_data = [
        [Paragraph("<b>Projet :</b>", body), Paragraph("Mini-Projet Master Intelligence Artificielle (Promotion 2026)", body)],
        [Paragraph("<b>Auteurs :</b>", body), Paragraph("Mustapha Bouzid & Mohamed Cheikh", body)],
        [Paragraph("<b>Domaines :</b>", body), Paragraph("Vision par Ordinateur, Deep Learning, Réalité Mixte Web (Three.js), LLM & RAG", body)],
        [Paragraph("<b>Dépôt Source :</b>", body), Paragraph("https://github.com/mohamed-cheiikh/Mini-Projet", body)],
        [Paragraph("<b>Statut :</b>", body), Paragraph("Version corrigée du 30/11/2026 — chiffres vérifiés contre le code et les métriques du dépôt", body)],
        [Paragraph("<b>Date :</b>", body), Paragraph("Novembre 2026", body)],
    ]
    t_meta = Table(meta_data, colWidths=[3.2 * cm, 13.8 * cm])
    t_meta.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 0),
        ('RIGHTPADDING', (0,0), (-1,-1), 0),
    ]))
    story.append(t_meta)
    
    story.append(Spacer(1, 2.5 * cm))
    story.append(HRFlowable(width="100%", thickness=0.5, color=BORDER_COLOR, spaceAfter=10))
    story.append(Paragraph("Département d'Informatique & Intelligence Artificielle &bull; Rapport Technique d'Évaluation", ParagraphStyle('FootMeta', fontName='DejaVuSans', fontSize=8, textColor=TEXT_MUTED)))
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # RÉSUMÉ & TABLE DES MATIÈRES
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("Résumé Exécutif", h1))
    story.append(Paragraph(
        "Ce projet présente la conception, l'implémentation et l'évaluation rigoureuse de <b>SignCoach MR</b>, un assistant tuteur interactif dédié à l'apprentissage de l'American Sign Language (ASL). "
        "Le système repose sur une approche de <i>réalité mixte portable</i> sans équipement immersif lourd, exploitant la caméra frontale standard d'un smartphone ou d'un ordinateur portable. "
        "La chaîne de traitement intègre une détection tridimensionnelle des repères articulaires (landmarks) via MediaPipe, un classifieur statique d'alphabet par perceptron multicouche (MLP 42→128→64→32→26) atteignant <b>94,54 % d'exactitude</b> sur un jeu réel de points clés (découpage aléatoire, non indépendant des personnes), "
        "un classifieur séquentiel de 8 mots validé en Leave-One-Person-Out (LOGO) sur <b>3 signeurs virtuels</b> (<b>98,5 % de rappel</b>, données synthétiques), et un moteur d'évaluation phonologique articulé autour des 5 paramètres linguistiques de Stokoe et ASL-LEX 2.0. "
        "Un module de génération augmentée par récupération (RAG déterministe) adossé à un tuteur LLM (Gemini 3.1 Flash-Lite, puis Groq Llama 3.3, puis un expert local hors ligne) contraint les retours pédagogiques à trois phrases et à l'erreur réellement mesurée. "
        "La généralisation à de nouvelles personnes réelles (H1) reste à démontrer par une collecte avec consentement.",
        body
    ))

    story.append(Spacer(1, 6))
    story.append(Paragraph("Executive Abstract", h2))
    story.append(Paragraph(
        "<i>This paper presents the design, implementation, and rigorous evaluation of SignCoach MR, an interactive educational tutor for American Sign Language (ASL) beginners. "
        "Operating as a mobile mixed-reality progressive web application, the system tracks 21 3D hand landmarks in real time via MediaPipe, overlays an interactive Three.js 3D ghost hand, "
        "and evaluates execution through a hybrid recognition architecture combining phonological rule constraints with lightweight deep learning models. "
        "The deployed static alphabet MLP reaches 94.54% accuracy on a real keypoint dataset (random, not signer-independent split), and the 8-word sequential classifier reaches 98.5% average recall in Leave-One-Person-Out validation on synthetic (virtual) signers. "
        "Deterministic RAG retrieval constrains the LLM tutor to the measured error and to the sign card, with a sub-millisecond offline fallback. Generalisation to new real signers remains to be demonstrated.</i>",
        body
    ))

    story.append(Spacer(1, 14))
    story.append(Paragraph("Table des Matières Synthétique", h2))
    
    TOC_TITLES = ['Contexte, Problématique et Hypothèses de Recherche', "Fondements Linguistiques de l'ASL et État de l'Art", 'Architecture Système et Pipeline de Réalité Mixte', "Deep Learning I — Modèles MLP pour l'Alphabet Statique", 'Deep Learning II — Modèle Séquentiel et Trajectoires Temporelles', "Analyse de la Précision, Taux d'Erreur et Matrice de Confusion", "Moteur d'Évaluation Hybride Phonologique (5 Paramètres)", 'Tuteur Intelligent RAG & Modèles de Langage (LLM)', "Validation Expérimentale, Métriques Mesurées et Banc d'Essai", 'Limites Scientifiques, Considérations Éthiques et Perspectives', 'Conclusion Générale et Bilan des Hypothèses', 'Références Bibliographiques']
    toc_data = [
        [Paragraph(f"<b>Section {i}</b>", body), Paragraph(t, body), Paragraph(f"p. {SECTION_PAGES.get(i, '?')}", body)]
        for i, t in enumerate(TOC_TITLES, start=1)
    ]
    t_toc = Table(toc_data, colWidths=[2.5 * cm, 13.0 * cm, 1.5 * cm])
    t_toc.setStyle(TableStyle([
        ('LINEBELOW', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('ALIGN', (2,0), (2,-1), 'RIGHT'),
    ]))
    story.append(t_toc)
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 1 & 2 : INTRODUCTION & FONDEMENTS
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("1. Contexte, Problématique et Hypothèses de Recherche", h1))
    story.append(Paragraph(
        "L'apprentissage d'une langue des signes soulève des défis cognitifs et biomécaniques majeurs pour les personnes entendantes débutantes. "
        "Contrairement aux langues orales fondées sur une chaîne phonatoire acoustique temporelle, la langue des signes mobilise un canal visuo-gestuel tridimensionnel "
        "articulé autour de la coordination spatiale fine des phalanges, de la position anatomique par rapport au buste et au visage, de l'orientation de la paume et du mouvement cinématique. "
        "Face à la pénurie d'enseignants qualifiés et à l'inaccessibilité économique des casques de réalité mixte dédiés (ex. Meta Quest, Apple Vision Pro), notre problématique se formule ainsi :",
        body
    ))

    # Box de citation de problématique
    prob_table = Table([[Paragraph("<b>Problématique Centrale :</b> <i>Un assistant basé sur un modèle de langage (LLM), associé à un module de reconnaissance d'apprentissage profond opérant sur des repères articulaires (landmarks) et à une expérience de réalité mixte portable sur smartphone, permet-il à des débutants d'acquérir les bases de l'ASL avec exactitude, fiabilité et sans hallucination pédagogique ?</i>", callout)]], colWidths=[17.0 * cm])
    prob_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), BG_LIGHT),
        ('BOX', (0,0), (-1,-1), 1, BORDER_COLOR),
        ('LINELEFT', (0,0), (-1,-1), 3, ACCENT),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 12),
        ('RIGHTPADDING', (0,0), (-1,-1), 12),
    ]))
    story.append(prob_table)
    story.append(Spacer(1, 8))

    story.append(Paragraph("Afin de cadrer scientifiquement l'investigation, quatre hypothèses de recherche ont été formulées :", body))
    
    hyp_data = [
        [Paragraph("<b>H1</b>", body), Paragraph("<b>Faisabilité de la Reconnaissance :</b> Un réseau de neurones compact entraîné sur des coordonnées normalisées de landmarks atteint un taux de reconnaissance supérieur à 85% sur signeurs inconnus.", body)],
        [Paragraph("<b>H2</b>", body), Paragraph("<b>Fiabilité du Tuteur Pédagogique :</b> L'adjonction d'un RAG déterministe adossé à des fiches linguistiques structurées réduit les hallucinations descriptives par rapport à un LLM sollicité sans contexte structuré.", body)],
        [Paragraph("<b>H3</b>", body), Paragraph("<b>Progression d'Apprentissage :</b> L'apprenant améliore significativement sa conformité gestuelle entre l'essai initial et les essais guidés, validée par des critères objectifs.", body)],
        [Paragraph("<b>H4</b>", body), Paragraph("<b>Efficacité de la Réalité Mixte :</b> La superposition en temps réel d'un guide virtuel semi-transparent (main fantôme) réduit le temps de convergence vers la posture anatomique correcte.", body)],
    ]
    t_hyp = Table(hyp_data, colWidths=[1.2 * cm, 15.8 * cm])
    t_hyp.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('LINEBELOW', (0,0), (-1,-1), 0.5, BORDER_COLOR),
    ]))
    story.append(t_hyp)
    story.append(Spacer(1, 10))

    story.append(Paragraph("2. Fondements Linguistiques de l'ASL et État de l'Art", h1))
    story.append(Paragraph(
        "Une méconception fréquente consiste à appréhender la langue des signes comme une simple dactylologie (épellation lettre par lettre) ou une traduction mot-à-mot de l'anglais parlé. "
        "L'ASL est une langue naturelle autonome, pourvue de sa propre syntaxe, de sa grammaire spatiale et de sa phonologie. "
        "Sur le plan phonologique, nous adoptons la décomposition fondamentale issue des travaux pionniers de William Stokoe (1960), consolidée par la base lexicale contemporaine <b>ASL-LEX 2.0</b> (Sehyr et al., 2021) :",
        body
    ))

    phono_params = [
        [Paragraph("<b>1. Forme de la main (Handshape) :</b>", body), Paragraph("Configuration des doigts (extension, flexion, opposition du pouce). 24 formes distinctes dans l'alphabet dactylologique.", body)],
        [Paragraph("<b>2. Emplacement (Location) :</b>", body), Paragraph("Site anatomique où le geste est exécuté (menton pour WATER, tempe pour HELLO, sternum pour PLEASE).", body)],
        [Paragraph("<b>3. Orientation (Palm Orientation) :</b>", body), Paragraph("Direction du vecteur normal de la paume (vers l'interlocuteur, vers le corps, vers le haut, latérale).", body)],
        [Paragraph("<b>4. Mouvement (Movement) :</b>", body), Paragraph("Trajectoire spatiotemporelle continue (arc descendant, double tapotement, rotation circulaire, hochement).", body)],
        [Paragraph("<b>5. Signes Bimanuels (Two-Hands) :</b>", body), Paragraph("Coordination spatiale entre main dominante active et main non dominante de soutien (ex. HELP, NAME).", body)],
    ]
    t_phono = Table(phono_params, colWidths=[5.0 * cm, 12.0 * cm])
    t_phono.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('LINEBELOW', (0,0), (-1,-1), 0.5, BORDER_COLOR),
    ]))
    story.append(t_phono)

    story.append(Paragraph(
        "Dans l'état de l'art (WLASL, Google Isolated Sign Language Recognition Kaggle, PopSign), les approches de vision par ordinateur reposaient historiquement sur des réseaux convolutifs 3D (I3D, SlowFast) traitant des flux vidéo bruts volumineux. "
        "Outre le coût calculatoire prohibitif sur terminal mobile, cette approche soulève des risques critiques d'atteinte à la vie privée. "
        "Notre choix technique se fonde sur l'extraction locale et immédiate des repères articulaires squelettiques (landmarks), isolant l'information purement géométrique sans jamais stocker ni transmettre la vidéo de l'utilisateur.",
        body
    ))
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 3 : ARCHITECTURE SYSTÈME
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("3. Architecture Système et Pipeline de Réalité Mixte", h1))
    story.append(Paragraph(
        "SignCoach MR est architecturé selon un principe de séparation stricte entre le traitement visuo-moteur temps réel (exécuté intégralement côté client dans le navigateur web) "
        "et la guidance pédagogique de haut niveau (orchestrée par une API FastAPI backend). Cette conception garantit un débit d'affichage supérieur à 30 images par seconde tout en respectant l'intégrité biométrique de l'apprenant.",
        body
    ))

    # Tableau du pipeline
    pipe_steps = [
        [Paragraph("<b>Étape</b>", table_header), Paragraph("<b>Module Logiciel</b>", table_header), Paragraph("<b>Entrée & Sortie</b>", table_header), Paragraph("<b>Fréquence / Latence</b>", table_header)],
        [Paragraph("1. Acquisition", table_cell), Paragraph("Webcam / Camera selfie mobile", table_cell), Paragraph("Flux vidéo RGB 1280x720 local", table_cell), Paragraph("30 FPS (~33 ms)", table_cell)],
        [Paragraph("2. Suivi Squelettique", table_cell), Paragraph("MediaPipe Hand & Face Landmarker", table_cell), Paragraph("21 points 3D/main + repères menton/yeux", table_cell), Paragraph("~15–25 ms (GPU, repli CPU) — ordre de grandeur", table_cell)],
        [Paragraph("3. Normalisation", table_cell), Paragraph("Repère anatomique invariant corporel", table_cell), Paragraph("Vecteur normalisé centré poignet / buste", table_cell), Paragraph("< 0.1 ms", table_cell)],
        [Paragraph("4. Inférence ML", table_cell), Paragraph("Classifieur MLP (Alphabet) & Séquentiel (Mots)", table_cell), Paragraph("Vecteur probabilités + classe prédite", table_cell), Paragraph(f"<b>{MEASURED['inference_latency_ms']['median']:.2f} ms</b> (médiane, séquentiel)", table_cell)],
        [Paragraph("5. Évaluation 5P", table_cell), Paragraph("Moteur Hybride Phonologique", table_cell), Paragraph("Score continu [0..1] + badges d'état", table_cell), Paragraph("< 0.2 ms", table_cell)],
        [Paragraph("6. Rendu MR 3D", table_cell), Paragraph("Three.js Ghost Hand PBR", table_cell), Paragraph("Coloration phalangienne dynamique", table_cell), Paragraph("60 FPS", table_cell)],
        [Paragraph("7. Tuteur LLM", table_cell), Paragraph("FastAPI RAG + Gemini / Groq API", table_cell), Paragraph("Conseil textuel structuré (3 phrases)", table_cell), Paragraph(f"{MEASURED['gemini']['median_ms']/1000:.1f} s médiane mesurée ({MEASURED['gemini']['min_ms']/1000:.1f}–{MEASURED['gemini']['max_ms']/1000:.0f} s), sur événement", table_cell)],
    ]
    t_pipe = Table(pipe_steps, colWidths=[2.6 * cm, 4.8 * cm, 6.0 * cm, 3.6 * cm])
    t_pipe.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), PRIMARY),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_pipe)
    story.append(Spacer(1, 10))

    story.append(Paragraph("3.1 Repère Anatomique Invariant et Normalisation Corporelle", h2))
    story.append(Paragraph(
        "Une vulnérabilité majeure des systèmes de reconnaissance de gestes sur caméra mobile réside dans la variabilité de la distance de l'utilisateur par rapport à l'objectif "
        "et dans le cadrage morphologique. Afin de rendre l'évaluation rigoureusement invariante, deux transformations mathématiques successives sont appliquées à chaque frame :",
        body
    ))

    # Formules mathématiques encadrées
    math_table = Table([[Paragraph(
        "<b>Formulation Mathématique de la Normalisation Géométrique Invariante :</b><br/><br/>"
        "<b>1. Centrage invariant sur l'ancre du poignet (Point 0) :</b><br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;x'<sub>i</sub> = x<sub>i</sub> - x<sub>0</sub> &nbsp;&nbsp;,&nbsp;&nbsp; y'<sub>i</sub> = y<sub>i</sub> - y<sub>0</sub> &nbsp;&nbsp;&nbsp;&nbsp;(&forall; i &isin; {0, ..., 20})<br/><br/>"
        "<b>2. Mise à l'échelle anatomique intrinsèque :</b><br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;s = max<sub>i</sub> (|x'<sub>i</sub>|, |y'<sub>i</sub>|)<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;x''<sub>i</sub> = x'<sub>i</sub> / s &nbsp;&nbsp;,&nbsp;&nbsp; y''<sub>i</sub> = y'<sub>i</sub> / s &nbsp;&nbsp;&rArr;&nbsp;&nbsp; x''<sub>i</sub>, y''<sub>i</sub> &isin; [-1.0, 1.0]<br/><br/>"
        "<b>3. Coordonnées spatiales relatives au repère corporel (Body Frame) :</b><br/>"
        "Pour les signes requérant une localisation faciale ou thoracique, les repères anatomiques menton (chin), tempe (forehead) et sternum (chest) sont extraits. "
        "L'échelle corporelle normalisatrice <i>s<sub>body</sub></i> est définie par la distance euclidienne inter-oculaire ou menton-sternum :<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;d<sub>rel</sub>(P<sub>main</sub>, P<sub>corps</sub>) = &parallel;P<sub>main</sub> - P<sub>corps</sub>&parallel;<sub>2</sub> / s<sub>body</sub>",
        body
    )]], colWidths=[17.0 * cm])
    math_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), BG_LIGHT),
        ('BOX', (0,0), (-1,-1), 1, BORDER_COLOR),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 12),
        ('RIGHTPADDING', (0,0), (-1,-1), 12),
    ]))
    story.append(math_table)
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 4 : DEEP LEARNING — MLP ALPHABET
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("4. Deep Learning I — Modèle MLP pour l'Alphabet Statique", h1))
    story.append(Paragraph(
        "L'alphabet dactylologique de l'ASL comprend 26 configurations manuelles, dont 24 statiques. Les lettres J et Z décrivent une trajectoire dans l'air : "
        "dans la version actuelle, elles sont évaluées <b>uniquement sur leur forme de main</b> (aucun suivi de trajectoire dédié), ce qui constitue une limite. "
        "Deux MLP ont été entraînés ; il est essentiel de ne pas confondre leurs résultats :<br/>"
        "&bull; <b>Modèle déployé</b> (utilisé par l'application, <code>public/models/alphabet_weights.json</code>) : MLP 42→128→64→32→26 entraîné sur un <b>jeu réel</b> de points clés ; "
        "exactitude de validation <b>94,54 %</b>.<br/>"
        "&bull; <b>Modèle d'étude synthétique</b> (<code>models/web_exported/</code>, non utilisé par l'application) : MLP 42→20→10→24 entraîné sur des <b>signeurs virtuels</b> ; exactitude de test 99,64 %.",
        body
    ))

    # Image de l'architecture MLP
    img_arch = os.path.join(CHARTS_DIR, "08_mlp_architecture.png")
    if os.path.exists(img_arch):
        story.append(Image(img_arch, width=15.0 * cm, height=5.4 * cm))
        story.append(Paragraph("<b>Figure 1 :</b> Architecture du MLP d'alphabet <b>déployé</b> (42 &rarr; 128 &rarr; 64 &rarr; 32 &rarr; 26), 171 Ko en JSON, inférence en JavaScript pur.", caption))

    story.append(Spacer(1, 6))
    story.append(Paragraph("4.1 Données, Protocoles de Découpage et Augmentation", h2))
    story.append(Paragraph(
        "<b>Modèle déployé :</b> entraîné sur un fichier de repères articulaires réels (<code>data/raw/keypoint_asl_real.csv</code>, environ 36 000 échantillons selon le script, "
        "<b>non inclus dans le dépôt</b> et donc non vérifiable ici). Le découpage est un <b>tirage aléatoire stratifié par lettre</b> (85 % / 15 %, <code>train_test_split</code>) : "
        "les mêmes personnes peuvent apparaître dans l'entraînement et la validation, l'exactitude de 94,54 % <b>n'est donc pas</b> une mesure sur signeurs inconnus. "
        "<b>Modèle synthétique :</b> 8 signeurs virtuels × 35 échantillons × 24 lettres (6 720 poses) générés par <code>generate_dataset.py</code>, découpés par signeur "
        "(entraînement : 5, validation : 1, test : 2 signeurs, soit 1 680 poses de test).",
        body
    ))
    story.append(Paragraph(
        "Pour le modèle déployé, 30 % d'échantillons supplémentaires perturbés sont ajoutés à l'entraînement (<code>augment_sample</code>) :",
        body
    ))

    aug_details = [
        [Paragraph("<b>Perturbation</b>", table_header), Paragraph("<b>Paramètres Appliqués</b>", table_header), Paragraph("<b>Justification Physique / Biomécanique</b>", table_header)],
        [Paragraph("Rotation 2D Aléatoire", table_cell), Paragraph("&theta; &sim; U(-8.0&deg;, +8.0&deg;)", table_cell), Paragraph("Compense l'inclinaison naturelle du poignet face au smartphone", table_cell)],
        [Paragraph("Facteur d'Échelle Aléatoire", table_cell), Paragraph("s &sim; U(0.92, 1.08)", table_cell), Paragraph("Simule la diversité morphologique (longueur des phalanges)", table_cell)],
        [Paragraph("Jitter Gaussien Additif", table_cell), Paragraph("&epsilon; &sim; N(0, &sigma;=0.012)", table_cell), Paragraph("Modélise le bruit de détection haute fréquence du capteur CMOS", table_cell)],
        [Paragraph("Miroir gaucher (inférence)", table_cell), Paragraph("x' = -x (mirrorLandmarks)", table_cell), Paragraph("<b>Pas une augmentation :</b> appliqué à l'inférence quand l'option « gaucher » est active", table_cell)],
    ]
    t_aug = Table(aug_details, colWidths=[4.2 * cm, 4.5 * cm, 8.3 * cm])
    t_aug.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_aug)

    story.append(Spacer(1, 6))
    story.append(Paragraph("4.2 Hyperparamètres et Comparaison d'Architectures", h2))
    story.append(Paragraph(
        "Sur le jeu <b>synthétique</b> découpé par signeur, trois classifieurs ont été comparés : k-Nearest Neighbors (k=3), MLP (20-10, Adam) et Random Forest (100 arbres, profondeur 14). "
        "Le MLP déployé (128-64-32) est ajouté à titre indicatif ; il n'a pas été évalué sur le même jeu.",
        body
    ))

    # Graphique de comparaison des modèles
    img_comp = os.path.join(CHARTS_DIR, "01_model_comparison.png")
    if os.path.exists(img_comp):
        story.append(Image(img_comp, width=15.0 * cm, height=7.38 * cm))
        story.append(Paragraph("<b>Figure 2 :</b> Exactitude (%) en validation et en test. Les trois premiers modèles : données synthétiques ; le dernier : données réelles, découpage aléatoire, sans jeu de test séparé.", caption))

    story.append(Paragraph(
        "Le k-NN atteint 99,46 % en test synthétique mais doit conserver tous les vecteurs d'entraînement (4 200 ici, ~30 000 sur le jeu réel) et son coût d'inférence croît en O(N). "
        "Le MLP synthétique atteint 99,64 % en test (fichier JSON de 43 Ko). <b>Réserve :</b> ses exactitudes enregistrées en entraînement, validation et test sont strictement identiques (99,643 %), "
        f"ce qui n'a pas été reproduit : un nouvel entraînement le 30/11/2026 donne {MEASURED['alphabet_synthetic_rerun']['train']:.2f} % / {MEASURED['alphabet_synthetic_rerun']['val']:.2f} % / {MEASURED['alphabet_synthetic_rerun']['test']:.2f} % "
        "(le générateur n'étant pas initialisé avec une graine fixe, les valeurs varient de quelques dixièmes). Ces scores proches de 100 % reflètent surtout la faible variabilité des données synthétiques.",
        body
    ))
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 5 : DEEP LEARNING — MODÈLE SÉQUENTIEL
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("5. Deep Learning II — Modèle Séquentiel et Trajectoires Temporelles", h1))
    story.append(Paragraph(
        "Les signes lexicaux de l'ASL (mots complets) sont intrinsèquement dynamiques : ils requièrent l'analyse d'une trajectoire cinématique déployée dans le temps. "
        "Nous avons développé un modèle de reconnaissance séquentiel opérant sur 9 classes représentatives du vocabulaire quotidien : "
        "<i>HELLO, THANK_YOU, PLEASE, HELP, SORRY, NAME, WATER, YES</i> et une classe de rejet <i>OTHER</i>.",
        body
    ))

    story.append(Paragraph("5.1 Espace de Représentation Cinématique à 24 Canaux", h2))
    story.append(Paragraph(
        "Chaque séquence temporelle brute subit un rééchantillonnage temporel invariant à <b>T = 32 frames</b> par interpolation linéaire continue. "
        "À chaque pas temporel t &isin; [0, 31], un vecteur de descripteurs de <b>24 canaux normalisés</b> est extrait, générant une empreinte globale de <b>768 dimensions</b> (32 &times; 24) :",
        body
    ))

    channels_data = [
        [Paragraph("<b>Canaux</b>", table_header), Paragraph("<b>Grandeur Mesurée</b>", table_header), Paragraph("<b>Formulation Mathématique & Signification</b>", table_header)],
        [Paragraph("0 - 1", table_cell), Paragraph("Position relative poignet / ancre", table_cell), Paragraph("(P<sub>wrist</sub> - P<sub>anchor</sub>) / s<sub>body</sub> : Ancrage spatial absolu", table_cell)],
        [Paragraph("2 - 7", table_cell), Paragraph("Positions relatives des doigts", table_cell), Paragraph("Vecteurs poignet &rarr; index, pouce, auriculaire (forme manuelle)", table_cell)],
        [Paragraph("8 - 11", table_cell), Paragraph("Vitesses vectorielles instantanées", table_cell), Paragraph("v = (P<sub>t</sub> - P<sub>t-1</sub>) / &Delta;t : Détection des impulsions et accélérations", table_cell)],
        [Paragraph("12 - 15", table_cell), Paragraph("Distances métriques intra-main", table_cell), Paragraph("Ouverture pouce-auriculaire, pouce-index, écartement interdigital", table_cell)],
        [Paragraph("16 - 19", table_cell), Paragraph("Distances aux ancres corporelles", table_cell), Paragraph("Proximité euclidienne au menton, à la bouche, au front et au sternum", table_cell)],
        [Paragraph("20 - 23", table_cell), Paragraph("Coordination bi-manuelle", table_cell), Paragraph("Indicateur de présence 2ème main, distance inter-poignets, croisement", table_cell)],
    ]
    t_chan = Table(channels_data, colWidths=[2.2 * cm, 5.0 * cm, 9.8 * cm])
    t_chan.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
    ]))
    story.append(t_chan)
    story.append(Spacer(1, 6))

    story.append(Paragraph("5.2 Validation Croisée Leave-One-Person-Out (LOGO)", h2))
    story.append(Paragraph(
        "L'un des écueils majeurs documentés dans la littérature de reconnaissance gestuelle est le surapprentissage de l'identité du signeur (Signer Overfitting). "
        "Nous avons appliqué un protocole <b>Leave-One-Person-Out (LOGO)</b> : le modèle est évalué sur un signeur dont aucune donnée n'a été vue à l'entraînement. "
        "<b>Important :</b> les 405 séquences proviennent de <b>3 signeurs virtuels</b> générés procéduralement (variations d'échelle 0,85–1,15 et de vitesse 0,8×–1,3×) ; "
        "ce protocole valide le pipeline, pas la reconnaissance sur de vraies personnes.",
        body
    ))

    # Graphique LOGO
    img_logo = os.path.join(CHARTS_DIR, "04_logo_cv.png")
    if os.path.exists(img_logo):
        story.append(Image(img_logo, width=13.0 * cm, height=5.9 * cm))
        story.append(Paragraph(f"<b>Figure 3 :</b> Validation LOGO par signeur virtuel exclu. Exactitude moyenne de {MEASURED['sequence_logo']['mean_accuracy']:.2f} % (reproduite le 30/11/2026), au-dessus du seuil de 85 % — sur données synthétiques uniquement.", caption))

    story.append(Paragraph(
        "Le réseau dense séquentiel intègre une couche cachée de 48 unités ReLU et 9 unités de sortie Softmax étalonnées par <b>Temperature Scaling</b> (T = 1.15) "
        "afin d'éviter une sur-confiance sur les classes ambiguës. L'entraînement a été mené sur 140 époques avec optimiseur SGD à impulsion (Momentum = 0.85, learning rate = 0.02, décroissance de poids L2 = 0.001).",
        body
    ))
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 6 : ANALYSE DES PERFORMANCES ET ERREURS
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("6. Analyse Complète de la Précision, Taux d'Erreur et Matrice de Confusion", h1))
    story.append(Paragraph(
        "Les analyses détaillées ci-dessous portent sur le <b>MLP synthétique</b> (seul modèle dont le rapport par lettre est conservé dans le dépôt). "
        "Le rapport par lettre du modèle déployé (94,54 %) n'a pas été sauvegardé et devra être régénéré avec le jeu réel.",
        body
    ))

    # Graphique F1-Score par lettre
    img_f1 = os.path.join(CHARTS_DIR, "02_f1_per_letter.png")
    if os.path.exists(img_f1):
        story.append(Image(img_f1, width=16.0 * cm, height=6.2 * cm))
        story.append(Paragraph("<b>Figure 4 :</b> F1-score par lettre (MLP synthétique, 1 680 poses de 2 signeurs virtuels non vus). <b>17 lettres sur 24</b> atteignent 100 % ; A, E, R, S, T, U et V sont touchées par au moins une erreur.", caption))

    story.append(Spacer(1, 4))
    story.append(Paragraph("6.1 Matrice de Confusion Normalisée et Paires Ambigües", h2))
    story.append(Paragraph(
        "Sur les 1 680 prédictions de test (70 par classe), le modèle commet <b>6 erreurs</b>, soit un taux d'erreur de 0,36 % (exactitude 99,64 %) — sur données synthétiques.",
        body
    ))

    # Heatmap de confusion
    img_cm = os.path.join(CHARTS_DIR, "03_confusion_matrix.png")
    if os.path.exists(img_cm):
        story.append(Image(img_cm, width=13.0 * cm, height=11.4 * cm))
        story.append(Paragraph("<b>Figure 5 :</b> Matrice de confusion normalisée du MLP synthétique (24 classes statiques) ; les 6 erreurs hors diagonale sont indiquées en rouge.", caption))

    story.append(PageBreak())

    story.append(Paragraph("6.2 Analyse Linguistique et Anatomique des Confusions Observées", h2))
    story.append(Paragraph(
        "Conformément aux préconisations méthodologiques d'évaluation en Deep Learning, les éléments extra-diagonaux ont été disséqués sous l'angle de la biomécanique gestuelle :",
        body
    ))

    conf_table = [
        [Paragraph("<b>Paire Confondue</b>", table_header), Paragraph("<b>Nb d'Erreurs</b>", table_header), Paragraph("<b>Taux d'Erreur</b>", table_header), Paragraph("<b>Explication Anatomique & Phonologique</b>", table_header)],
        [Paragraph("T &rarr; A", table_cell), Paragraph("2 / 70", table_cell), Paragraph("2.86%", table_cell), Paragraph("Pour la lettre T, le pouce s'intercale entre l'index et le majeur pliés. Pour la lettre A, le pouce repose sur le flanc de l'index. En projection 2D sous certains angles d'incidence, l'occlusion du pouce crée une ambiguïté géométrique.", table_cell)],
        [Paragraph("U &rarr; R", table_cell), Paragraph("1 / 70", table_cell), Paragraph("1.43%", table_cell), Paragraph("La lettre U aligne l'index et le majeur parallèles et conjoints. La lettre R croise l'index par-dessus le majeur. Un croisement incomplet ou une vue strictement frontale peut masquer le chevauchement 3D.", table_cell)],
        [Paragraph("R &rarr; U", table_cell), Paragraph("1 / 70", table_cell), Paragraph("1.43%", table_cell), Paragraph("Réciproque exacte de l'ambiguïté U &rarr; R.", table_cell)],
        [Paragraph("U &rarr; V", table_cell), Paragraph("1 / 70", table_cell), Paragraph("1.43%", table_cell), Paragraph("U présente les deux doigts serrés, tandis que V les présente écartés en ciseau. Si l'écartement interdigital mesuré est intermédiaire (~12&deg;), la frontière de décision Softmax oscille.", table_cell)],
        [Paragraph("S &rarr; E", table_cell), Paragraph("1 / 70", table_cell), Paragraph("1.43%", table_cell), Paragraph("S correspond à un poing fermé avec pouce croisant les phalanges. E replie les 4 doigts vers le bas au contact du pouce. Une perspective d'élévation peut comprimer cette distinction.", table_cell)],
    ]
    t_conf = Table(conf_table, colWidths=[2.6 * cm, 2.0 * cm, 2.2 * cm, 10.2 * cm])
    t_conf.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_conf)

    story.append(Spacer(1, 8))

    # Deux graphiques côte à côte : Taux d'erreur et Précision/Rappel séquentiel
    img_err = os.path.join(CHARTS_DIR, "06_error_rate.png")
    img_seq = os.path.join(CHARTS_DIR, "05_seq_precision_recall.png")
    if os.path.exists(img_err) and os.path.exists(img_seq):
        side_table = Table([[
            Image(img_err, width=8.2 * cm, height=6.5 * cm),
            Image(img_seq, width=8.2 * cm, height=6.5 * cm)
        ]], colWidths=[8.5 * cm, 8.5 * cm])
        side_table.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('LEFTPADDING', (0,0), (-1,-1), 0),
            ('RIGHTPADDING', (0,0), (-1,-1), 0),
        ]))
        story.append(side_table)
        story.append(Paragraph("<b>Figure 6 :</b> À gauche, taux d'erreur (rappel manqué) par lettre du MLP synthétique : 4 lettres (R, S, T, U) ont au moins une erreur. À droite, précision et rappel par classe du modèle séquentiel en LOGO (signeurs virtuels).", caption))

    story.append(Spacer(1, 6))
    story.append(Paragraph("6.3 Performance et Faux Positifs sur Négatifs Ciblés", h2))
    story.append(Paragraph(
        "Un écueil classique des modèles d'IA éducatifs réside dans la validation abusive de gestes incorrects ou de postures parasites (faux positifs). "
        "Nous avons soumis le pipeline à des cas de tests négatifs obligatoires ciblés : "
        "geste statique présenté alors qu'un tapotement est requis (négatif D1 pour WATER), une seule main présentée alors que deux sont exigées (négatif D2 pour HELP), "
        "et main statique au torse au lieu d'un départ au menton (négatif D3 pour THANK_YOU). "
        "Sur ces cas, le moteur phonologique enregistre <b>0 % de faux positifs</b>. Depuis le 30/11/2026, le tuteur backend applique aussi la règle D1 "
        "(un signe à mouvement n'est plus déclaré réussi si la similarité de mouvement est inférieure à 0,40), vérifiée par un test pytest dédié. "
        "Ces cas négatifs restent synthétiques et peu nombreux (3 scénarios).",
        body
    ))
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 7 : ÉVALUATION PHONOLOGIQUE HYBRIDE
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("7. Moteur d'Évaluation Hybride Phonologique (5 Paramètres)", h1))
    story.append(Paragraph(
        "L'un des apports majeurs de ce travail réside dans son <b>architecture hybride</b> : "
        "le modèle d'apprentissage profond ne décide pas seul de la validité d'un geste. Il est encapsulé dans une barrière étanche de règles phonologiques déterministes. "
        "Cette conception résout définitivement le problème des classifieurs statistiques « boîte noire » qui valident un signe lorsque la forme de la main est correcte mais que celle-ci est placée au mauvais endroit.",
        body
    ))

    # Diagramme du flux d'évaluation hybride
    flow_box = [
        [Paragraph("<b>Principe Fondamental du Moteur d'Évaluation Hybride (sign_evaluator.js) :</b><br/>"
                   "&bull; <b>Checks Obligatoires Déterministes :</b> Emplacement anatomique (Location), Mouvement requis (Motion tracking), Coordination 2 mains.<br/>"
                   "&bull; <b>Checks de Tolérance Continue :</b> Configuration fine des phalanges (Handshape, poids réduit sur le pouce), Orientation de la paume.<br/>"
                   "&bull; <b>Règle de Sécurité Absolue :</b> Si un seul check obligatoire échoue (ex. WATER exécuté sur la poitrine au lieu du menton), "
                   "le score continu global est <b>plafonné à 0.68</b> (puis réduit par un facteur 0.45 + 0.55 × ratio) et le signe n'est pas validé. "
                   "Le modèle de Deep Learning séquentiel <b>ne peut jamais forcer la validation</b> d'une posture linguistiquement fausse.", callout)]
    ]
    t_flow_box = Table(flow_box, colWidths=[17.0 * cm])
    t_flow_box.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), BG_LIGHT),
        ('BOX', (0,0), (-1,-1), 1, BORDER_COLOR),
        ('LINELEFT', (0,0), (-1,-1), 3, SECONDARY),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 12),
        ('RIGHTPADDING', (0,0), (-1,-1), 12),
    ]))
    story.append(t_flow_box)
    story.append(Spacer(1, 8))

    story.append(Paragraph("7.1 Tolérance Morphologique sur le Pouce (Principe E1)", h2))
    story.append(Paragraph(
        "L'analyse empirique des caméras 2D démontre que le pouce est le doigt le plus fréquemment soumis à des occlusions ou à du bruit de reconstruction 3D, "
        "notamment pour les configurations fermées (formes A, S, B). Dans notre évaluateur phalangien, le poids attribué au pouce a été fixé à <b>0.15</b>, "
        "tandis que les quatre doigts primaires (index, majeur, annulaire, auriculaire) concentrent 0.85 du poids de décision. "
        "Ce réglage élimine les faux négatifs intempestifs tout en maintenant une sélectivité stricte sur les doigts caractéristiques.",
        body
    ))

    story.append(Paragraph("7.2 Score Continu et Monotone sans Contradiction (Principes E2, E6, E7)", h2))
    story.append(Paragraph(
        "Afin de guider l'apprenant sans effet de seuil binaire frustrant, le système calcule un score continu s &isin; [0.0, 1.0]. "
        "Chaque sous-paramètre produit une valeur continue dans [0, 1] ; le score global est leur moyenne pondérée :",
        body
    ))

    score_math = Table([[Paragraph(
        "<b>Calcul du Score Continu Global :</b><br/><br/>"
        "s<sub>raw</sub> = (&sum; w<sub>i</sub> &times; val<sub>i</sub>) / (&sum; w<sub>i</sub>)<br/><br/>"
        "En présence d'un échec sur au moins un critère obligatoire k &isin; {Location, Movement, TwoHands} :<br/>"
        "s<sub>final</sub> = min(0.68, s<sub>raw</sub>) &times; &prod;<sub>k</sub> [ 0.45 + 0.55 &times; (val<sub>k</sub> / th<sub>k</sub>) ]<br/><br/>"
        "Ce calcul est croissant en chaque sous-score (un geste qui s'améliore ne voit pas son score baisser), et badge, jauge et conseil local sont dérivés du même résultat "
        "(absence de contradiction vérifiée par <code>test_evaluate_sign.js</code>).",
        body
    )]], colWidths=[17.0 * cm])
    score_math.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), BG_ALT),
        ('BOX', (0,0), (-1,-1), 1, BORDER_COLOR),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 12),
        ('RIGHTPADDING', (0,0), (-1,-1), 12),
    ]))
    story.append(score_math)
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 8 : TUTEUR INTELLIGENT RAG & LLM
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("8. Tuteur Intelligent RAG & Modèles de Langage (LLM)", h1))
    story.append(Paragraph(
        "L'intégration d'un tuteur basé sur un grand modèle de langage (LLM) dans un dispositif d'apprentissage gestuel comporte un risque éthique et pédagogique majeur : "
        "l'<b>hallucination</b>. Si le LLM invente des caractéristiques gestuelles inexistantes ou contredit les canons linguistiques de l'ASL, l'outil devient néfaste pour l'apprenant. "
        "Nous avons mis en place un cadre de prompt et de récupération d'information qui limite fortement ce risque (voir limites en 8.4).",
        body
    ))

    story.append(Paragraph("8.1 Catalogue Validé de Fiches de Signes (RAG Déterministe)", h2))
    story.append(Paragraph(
        "La base de connaissances du tuteur repose sur un catalogue de <b>52 fiches de signes structurées en YAML</b> (26 lettres et 26 mots), validées par un schéma JSON. "
        "Chaque fiche décrit les paramètres phonologiques, les erreurs courantes et des astuces ; elles sont marquées <code>PENDING_HUMAN_REVIEW</code> (pas encore relues par un locuteur ASL). "
        "Le prompt système interdit au LLM d'utiliser autre chose que la fiche injectée, et lui impose comme unique correction l'erreur <b>mesurée</b> (<code>PRIORITY_FIX</code> calculé par <code>assess_attempt</code>).",
        body
    ))

    story.append(Paragraph("8.2 La Règle Absolue des Trois Phrases (Annexe A)", h2))
    story.append(Paragraph(
        "Conformément à la théorie de la charge cognitive (Sweller) et aux préconisations d'accessibilité pour apprenants débutants, le tuteur respecte scrupuleusement "
        "la <b>règle des trois phrases maximum</b> :",
        body
    ))

    rules_data = [
        [Paragraph("<b>Phrase 1 : Renforcement Positif</b>", table_header), Paragraph("Identifie précisément ce qui est réussi dans l'essai (ex. <i>« Excellent handshape, your fingers are properly positioned. »</i>)", table_cell)],
        [Paragraph("<b>Phrase 2 : Priorité Unique</b>", table_header), Paragraph("Isole l'unique défaut le plus pénalisant issu de <code>assess_attempt</code> (ex. <i>« Raise your hand slightly to touch near your chin. »</i>)", table_cell)],
        [Paragraph("<b>Phrase 3 : Conseil Bienveillant</b>", table_header), Paragraph("Délivre une astuce pratique extraite de la fiche (ex. <i>« Relax your wrist as you execute the downward motion. »</i>)", table_cell)],
    ]
    t_rules = Table(rules_data, colWidths=[5.5 * cm, 11.5 * cm])
    t_rules.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (0,-1), PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (1,0), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_rules)
    story.append(Spacer(1, 6))

    story.append(Paragraph("8.3 Triple Moteur avec Basculement Déterministe Instantané", h2))
    story.append(Paragraph(
        "Afin d'assurer une robustesse opérationnelle totale (résilience aux pannes réseau, expiration de quota API ou mode hors-ligne), "
        "le backend FastAPI implémente un mécanisme de basculement hiérarchique à trois niveaux :",
        body
    ))

    tutor_engines = [
        [Paragraph("<b>Niveau</b>", table_header), Paragraph("<b>Moteur Actif</b>", table_header), Paragraph("<b>Latence Moyenne</b>", table_header), Paragraph("<b>Comportement & Rôle</b>", table_header)],
        [Paragraph("1. Principal", table_cell), Paragraph("Gemini 3.1 Flash-Lite (Google)", table_cell), Paragraph(f"{MEASURED['gemini']['median_ms']/1000:.1f} s médiane ({MEASURED['gemini']['min_ms']/1000:.1f}–{MEASURED['gemini']['max_ms']/1000:.0f} s)", table_cell), Paragraph("Moteur par défaut : prompt system avec contexte RAG injecté", table_cell)],
        [Paragraph("2. Secours Cloud", table_cell), Paragraph("Groq Llama 3.3 70B Versatile", table_cell), Paragraph("non mesurée (pas de clé)", table_cell), Paragraph("Basculement automatique si Gemini échoue ou dépasse LLM_TIMEOUT_SECONDS (8 s par défaut)", table_cell)],
        [Paragraph("3. Secours Local", table_cell), Paragraph("Expert Heuristique Déterministe", table_cell), Paragraph("<b>&lt; 1 ms</b>", table_cell), Paragraph("Algorithme local Python pur garantissant 100% de disponibilité sans connexion Internet", table_cell)],
    ]
    t_eng = Table(tutor_engines, colWidths=[2.2 * cm, 4.8 * cm, 3.0 * cm, 7.0 * cm])
    t_eng.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_eng)
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        f"<b>Mesure réelle (30/11/2026) :</b> sur {MEASURED['gemini']['n']} appels Gemini avec le prompt complet, la latence médiane est de "
        f"{MEASURED['gemini']['median_ms']/1000:.1f} s (min {MEASURED['gemini']['min_ms']/1000:.1f} s, max {MEASURED['gemini']['max_ms']/1000:.0f} s) ; "
        f"{MEASURED['gemini']['ok']} appels sur {MEASURED['gemini']['n']} ont abouti ({MEASURED['gemini']['failures']}) et {MEASURED['gemini']['under_8s']} ont répondu en moins de 8 s. "
        "Le repli automatique est donc indispensable. L'interface affiche immédiatement le conseil local, "
        "puis le conseil IA quand il arrive, avec le nom du moteur qui l'a produit.", body))
    story.append(Paragraph("8.4 Limites du Tuteur", h2))
    story.append(Paragraph(
        "Les tests pytest s'exécutent <b>hors ligne</b> (clés LLM neutralisées) : ils vérifient l'expert local, les règles et l'API, mais pas les réponses réelles de Gemini. "
        "La règle des trois phrases est garantie par troncature côté serveur ; l'absence d'hallucination du LLM est fortement contrainte par le prompt mais <b>n'est pas prouvée</b> "
        "et devrait être évaluée sur un échantillon de réponses annotées.", body))
    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 9 : VALIDATION EXPÉRIMENTALE & MÉTRIQUES
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("9. Validation Expérimentale, Métriques Mesurées et Banc d'Essai", h1))
    story.append(Paragraph(
        "La validation du système SignCoach MR s'appuie sur une double instrumentation logicielle : "
        "un banc d'évaluation unitaire et d'intégration côté backend (108 tests pytest couvrant l'intégrité RAG, la règle des 3 phrases, la résilience aux injections et le cas négatif D1) "
        "et 8 suites automatisées côté frontend (Node.js) vérifiant la fidélité de reconnaissance, la parité numérique et la latence temps réel.",
        body
    ))

    # Tableau comparatif Objectifs vs Mesurés
    OK = "<font color='#047857'><b>CONFORME</b></font>"
    EST = "<font color='#b45309'><b>ESTIMÉ</b></font>"
    SYN = "<font color='#b45309'><b>SYNTHÉTIQUE</b></font>"
    metrics_summary = [
        [Paragraph("<b>Indicateur (KPI)</b>", table_header), Paragraph("<b>Objectif</b>", table_header), Paragraph("<b>Valeur Mesurée</b>", table_header), Paragraph("<b>Méthode & Environnement</b>", table_header), Paragraph("<b>Statut</b>", table_header)],
        [Paragraph("Rappel moyen mots — LOGO", table_cell), Paragraph("&ge; 85.0%", table_cell), Paragraph(f"<b>{MEASURED['sequence_logo']['mean_recall']:.1f}%</b>", table_cell), Paragraph("3 signeurs <b>virtuels</b>, 9 classes (8 mots + OTHER)", table_cell), Paragraph(SYN, table_cell)],
        [Paragraph("Rappel / précision mots — banc JS", table_cell), Paragraph("&ge; 85.0%", table_cell), Paragraph(f"<b>{MEASURED['js_bench']['macro_recall']:.1f}% / {MEASURED['js_bench']['macro_precision']:.1f}%</b>", table_cell), Paragraph("168 séquences synthétiques (test_phase4_evaluation.js)", table_cell), Paragraph(SYN, table_cell)],
        [Paragraph("Exactitude alphabet — modèle déployé", table_cell), Paragraph("&ge; 90.0%", table_cell), Paragraph("<b>94.54%</b>", table_cell), Paragraph("Jeu réel, découpage aléatoire 85/15 (non indépendant des personnes)", table_cell), Paragraph(OK, table_cell)],
        [Paragraph("Exactitude alphabet — modèle synthétique", table_cell), Paragraph("&ge; 90.0%", table_cell), Paragraph("<b>99.64%</b>", table_cell), Paragraph("1 680 poses de 2 signeurs virtuels non vus ; non déployé", table_cell), Paragraph(SYN, table_cell)],
        [Paragraph("Faux positifs sur négatifs ciblés", table_cell), Paragraph("&le; 3.0%", table_cell), Paragraph("<b>0.0% (0 FP)</b>", table_cell), Paragraph("Cas D1, D2, D3 (+ test backend D1)", table_cell), Paragraph(OK, table_cell)],
        [Paragraph("Latence d'inférence médiane", table_cell), Paragraph("&le; 10.0 ms", table_cell), Paragraph(f"<b>{MEASURED['inference_latency_ms']['median']:.2f} ms</b>", table_cell), Paragraph("performance.now(), 1 cœur JS", table_cell), Paragraph(OK, table_cell)],
        [Paragraph("Latence d'inférence P95", table_cell), Paragraph("&le; 20.0 ms", table_cell), Paragraph(f"<b>{MEASURED['inference_latency_ms']['p95']:.2f} ms</b>", table_cell), Paragraph("Percentile 95 sur 500 inférences", table_cell), Paragraph(OK, table_cell)],
        [Paragraph("Débit d'inférence (laptop)", table_cell), Paragraph("&ge; 24 FPS", table_cell), Paragraph(f"<b>{MEASURED['inference_latency_ms']['fps_laptop']} FPS</b>", table_cell), Paragraph("Inférence seule, sans rendu Three.js", table_cell), Paragraph(OK, table_cell)],
        [Paragraph("Débit d'inférence (mobile)", table_cell), Paragraph("&ge; 15 FPS", table_cell), Paragraph(f"<b>~{MEASURED['inference_latency_ms']['fps_mobile_estimated']} FPS</b>", table_cell), Paragraph("<b>Estimation</b> (facteur ×2,5), non mesurée sur téléphone", table_cell), Paragraph(EST, table_cell)],
        [Paragraph("Latence tuteur Gemini", table_cell), Paragraph("—", table_cell), Paragraph(f"<b>{MEASURED['gemini']['median_ms']/1000:.1f} s</b> (médiane)", table_cell), Paragraph(f"{MEASURED['gemini']['n']} appels réels, repli après 8 s", table_cell), Paragraph("<b>MESURÉ</b>", table_cell)],
        [Paragraph("Taux de réussite tests backend", table_cell), Paragraph("100%", table_cell), Paragraph("<b>108 / 108</b>", table_cell), Paragraph("pytest (taux de réussite, pas une couverture de code)", table_cell), Paragraph(OK, table_cell)],
        [Paragraph("Taux de réussite tests frontend", table_cell), Paragraph("100%", table_cell), Paragraph("<b>8 suites, 0 échec</b>", table_cell), Paragraph("Node.js (idem)", table_cell), Paragraph(OK, table_cell)],
    ]
    t_met = Table(metrics_summary, colWidths=[3.9 * cm, 1.8 * cm, 2.6 * cm, 6.0 * cm, 2.7 * cm])
    t_met.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('ALIGN', (1,1), (2,-1), 'CENTER'),
        ('ALIGN', (4,1), (4,-1), 'CENTER'),
    ]))
    story.append(t_met)
    story.append(Spacer(1, 8))

    # Deux figures côte à côte : Latence & Métriques globales
    img_lat = os.path.join(CHARTS_DIR, "07_latency.png")
    img_glob = os.path.join(CHARTS_DIR, "09_global_metrics.png")
    if os.path.exists(img_lat) and os.path.exists(img_glob):
        side_table2 = Table([[
            Image(img_lat, width=7.4 * cm, height=5.8 * cm),
            Image(img_glob, width=8.9 * cm, height=5.8 * cm)
        ]], colWidths=[8.5 * cm, 8.5 * cm])
        side_table2.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('LEFTPADDING', (0,0), (-1,-1), 0),
            ('RIGHTPADDING', (0,0), (-1,-1), 0),
        ]))
        story.append(KeepTogether([side_table2, Paragraph("<b>Figure 7 :</b> Latence d'inférence mesurée face aux seuils (gauche) ; métriques clés face à leur objectif, en distinguant données synthétiques et réelles (droite).", caption)]))

    story.append(PageBreak())

    # ═══════════════════════════════════════════════════════════════════════
    # SECTION 10 & 11 : LIMITES, ÉTHIQUE & CONCLUSION
    # ═══════════════════════════════════════════════════════════════════════
    story.append(Paragraph("10. Limites Scientifiques, Considérations Éthiques et Perspectives", h1))
    story.append(Paragraph(
        "La rigueur d'un travail d'ingénierie et de recherche impose d'exposer avec une transparence absolue les limites physiques, méthodologiques et déontologiques du dispositif.",
        body
    ))

    story.append(Paragraph("10.1 Limites Techniques et Physiques Identifiées", h2))
    limits_data = [
        [Paragraph("<b>Facteur Limitatif</b>", table_header), Paragraph("<b>Conséquence Opérationnelle</b>", table_header), Paragraph("<b>Mesure Compensatoire Implémentée</b>", table_header)],
        [Paragraph("Éclairage faible (< 40 Lux)", table_cell), Paragraph("Bruit de capteur empêchant la détection des repères distaux", table_cell), Paragraph("Seuil de confiance minimal (0.55) et consigne tuteur invitant à ajuster la lumière", table_cell)],
        [Paragraph("Capteurs webcam standard (30 FPS)", table_cell), Paragraph("Flou de bougé cinétique lors des transitions très vives (< 80 ms)", table_cell), Paragraph("Extrapolation de vitesse vectorielle sur fenêtre glissante (&le; 100 ms)", table_cell)],
        [Paragraph("Occlusions sévères en contre-plongée", table_cell), Paragraph("Masquage de la main de soutien lors du signe HELP", table_cell), Paragraph("Mémorisation de contact initié et tolérance géométrique d'élévation conjointe", table_cell)],
        [Paragraph("Marqueurs non-manuels hors périmètre", table_cell), Paragraph("Expressions faciales grammaticales non évaluées au stade actuel", table_cell), Paragraph("Mention explicite dans les conseils du tuteur rappelant leur caractère obligatoire", table_cell)],
        [Paragraph("Données synthétiques sur les mots", table_cell), Paragraph("Validation séquentielle opérée sur signeurs virtuels procéduraux", table_cell), Paragraph("Module de collecte multi-signeurs (CollectorView) intégré pour banc réel futur", table_cell)],
        [Paragraph("Alphabet : split non indépendant", table_cell), Paragraph("94,54 % surestime probablement la performance sur une nouvelle personne", table_cell), Paragraph("Refaire l'évaluation avec un découpage par personne (split_dataset.py)", table_cell)],
        [Paragraph("Vocabulaire du modèle séquentiel", table_cell), Paragraph("Seuls 8 mots sur 26 sont appris ; les 18 autres reposent sur les règles", table_cell), Paragraph("Mots signalés ★ dans l'interface ; démonstration centrée sur ces 8 mots", table_cell)],
        [Paragraph("Lettres J et Z ; formes ILY et 5", table_cell), Paragraph("Trajectoire de J/Z non suivie ; pas d'animation 3D ILY / 5 dans le modèle GLB", table_cell), Paragraph("Évaluation sur la forme ; main fantôme avec vraies poses ILY / 5", table_cell)],
        [Paragraph("Latence du LLM", table_cell), Paragraph("Gemini répond en 2 à > 20 s selon la charge", table_cell), Paragraph("Conseil local immédiat, repli Groq puis expert local après 8 s", table_cell)],
    ]
    t_lim = Table(limits_data, colWidths=[4.2 * cm, 6.0 * cm, 6.8 * cm])
    t_lim.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
    ]))
    story.append(t_lim)
    story.append(Spacer(1, 6))

    story.append(Paragraph("10.2 Éthique, Inclusion et Respect de la Communauté Sourde", h2))
    story.append(Paragraph(
        "Le développement de technologies appliquées aux langues des signes sans consultation des communautés concernées est un écueil éthique fréquent (souvent qualifié d'appropriation technologique). "
        "Nous avons souscrit aux principes déontologiques suivants : "
        "(1) <b>Respect de la langue :</b> l'ASL est traitée comme une langue vivante de plein droit ; "
        "(2) <b>Pas de fausse promesse :</b> l'outil se présente strictement comme un exerciseur pour débutants et ne prétend aucunement traduire des conversations continues ; "
        "(3) <b>Respect absolu de la vie privée :</b> aucune vidéo n'est enregistrée ni téléversée ; "
        "(4) <b>Processus de relecture :</b> les fiches de cours sont étiquetées <code>PENDING_HUMAN_REVIEW</code> dans l'attente d'une validation formelle par un locuteur natif sourd certifié ; (5) <b>Clés d'API :</b> stockées uniquement dans <code>.env</code>, exclu du dépôt.",
        body
    ))

    story.append(Spacer(1, 8))
    story.append(Paragraph("11. Conclusion Générale et Bilan des Hypothèses", h1))
    story.append(Paragraph(
        "Ce projet a permis de concevoir, implémenter et valider expérimentalement <b>SignCoach MR</b>, "
        "démontrant la faisabilité technique d'un assistant tuteur d'ASL en réalité mixte portable fonctionnant dans un navigateur web standard. "
        "Le bilan des quatre hypothèses initiales s'établit comme suit :",
        body
    ))

    verdict_data = [
        [Paragraph("<b>Hypothèse</b>", table_header), Paragraph("<b>Énoncé Synthétique</b>", table_header), Paragraph("<b>Preuve Expérimentale Obtenue</b>", table_header), Paragraph("<b>Verdict</b>", table_header)],
        [Paragraph("H1", table_cell), Paragraph("Reconnaissance fiable sur petit vocabulaire", table_cell), Paragraph("94,54 % (alphabet réel, split aléatoire) ; 98,5 % de rappel LOGO sur signeurs <b>virtuels</b> (mots)", table_cell), Paragraph("<font color='#b45309'><b>PARTIELLE *</b></font>", table_cell)],
        [Paragraph("H2", table_cell), Paragraph("Suppression des hallucinations via RAG", table_cell), Paragraph("Expert local conforme aux fiches sur 108 tests ; LLM contraint par le prompt, non évalué hors ligne", table_cell), Paragraph("<font color='#b45309'><b>PARTIELLE *</b></font>", table_cell)],
        [Paragraph("H3", table_cell), Paragraph("Progression mesurable des apprenants", table_cell), Paragraph("Score continu disponible ; aucune étude avec apprenants réalisée", table_cell), Paragraph("<font color='#b45309'><b>NON TESTÉE *</b></font>", table_cell)],
        [Paragraph("H4", table_cell), Paragraph("Efficacité du guide virtuel main fantôme", table_cell), Paragraph("Rendu Three.js fluide sans dégradation de la latence ; effet pédagogique non mesuré", table_cell), Paragraph("<font color='#b45309'><b>NON TESTÉE *</b></font>", table_cell)],
    ]
    t_verd = Table(verdict_data, colWidths=[1.5 * cm, 4.2 * cm, 8.3 * cm, 3.0 * cm])
    t_verd.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_ALT]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('ALIGN', (0,1), (0,-1), 'CENTER'),
        ('ALIGN', (3,1), (3,-1), 'CENTER'),
    ]))
    story.append(t_verd)
    story.append(Paragraph("<font size='7' color='#64748b'>* H1 nécessite une évaluation sur de nouvelles personnes réelles ; H2 une évaluation annotée des réponses du LLM ; H3 et H4 une étude pilote avec des apprenants. Les briques techniques correspondantes sont en place.</font>", caption))

    story.append(Spacer(1, 10))
    story.append(Paragraph("12. Références Bibliographiques", h1))
    
    refs = [
        "[1] Stokoe, W. C. (1960). <i>Sign Language Structure: An Outline of the Visual Communication Systems of the American Deaf</i>. Studies in Linguistics: Occasional Papers, 8.",
        "[2] Sehyr, Z. S., Caselli, N., Cohen-Goldberg, A. M., & Emmorey, K. (2021). <i>The ASL-LEX 2.0 Project: A database of lexical and phonological properties for American Sign Language</i>. The Journal of Deaf Studies and Deaf Education, 26(2), 263-277.",
        "[3] Lugaresi, C., et al. (2019). <i>MediaPipe: A Framework for Building Perception Pipelines</i>. arXiv preprint arXiv:1906.08172.",
        "[4] Li, D., et al. (2020). <i>Word-level Deep Sign Language Recognition from Video: A New Large-scale Dataset and Methods Comparison</i>. In Proceedings of the IEEE/CVF Winter Conference on Applications of Computer Vision (WACV), pp. 1459-1469.",
        "[5] Gebru, T., et al. (2021). <i>Datasheets for Datasets</i>. Communications of the ACM, 64(12), pp. 86-92.",
        "[6] Sweller, J. (2011). <i>Cognitive load theory</i>. Psychology of Learning and Motivation, 55, 37-76.",
        "[7] Benkhellat, S., & Chala, S. (2022). <i>Reconnaissance de l'alphabet de la langue des signes algérienne par réseaux de neurones profonds</i>. Mémoire de Master, Université Kasdi Merbah Ouargla.",
    ]
    for r in refs:
        story.append(Paragraph(r, ParagraphStyle('BibRef', fontName='DejaVuSans', fontSize=8, leading=12, textColor=TEXT_DARK, spaceAfter=4)))

    # Construction finale du document
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"[OK] Rapport PDF expert généré avec succès : {OUTPUT_PDF}")
    print(f"Taille du fichier : {os.path.getsize(OUTPUT_PDF) // 1024} Ko")

if __name__ == '__main__':
    create_report()          # 1er passage : relève la page de chaque section
    create_report()          # 2e passage : table des matières avec les bons numéros
    print("Pages des sections :", SECTION_PAGES)
