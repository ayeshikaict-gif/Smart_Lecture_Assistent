import os
import re
from io import BytesIO
from typing import List, Dict, Any
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

def _format_markdown_for_reportlab(text: str) -> str:
    """Converts standard markdown bold, italic, and code formatting to ReportLab XML tags."""
    if not text:
        return ""
    # Safe XML escaping
    escaped = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    # Bold **text** or __text__
    escaped = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', escaped)
    escaped = re.sub(r'__(.+?)__', r'<b>\1</b>', escaped)
    # Italic *text* or _text_
    escaped = re.sub(r'(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)', r'<i>\1</i>', escaped)
    # Inline code
    escaped = re.sub(r'`([^`]+)`', r'<font face="Courier" color="#172B4D">\1</font>', escaped)
    return escaped

class ExportService:
    @staticmethod
    def generate_notes_pdf(title: str, subject: str, content_markdown: str) -> BytesIO:
        """Generates a professional PDF document for lecture notes."""
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=54,
            leftMargin=54,
            topMargin=54,
            bottomMargin=54
        )
        
        styles = getSampleStyleSheet()
        
        # Professional color palette: Primary Navy #172B4D, Secondary Teal #20B8A6
        navy = colors.HexColor("#172B4D")
        teal = colors.HexColor("#20B8A6")
        dark_text = colors.HexColor("#1E293B")
        gray_sub = colors.HexColor("#64748B")

        title_style = ParagraphStyle(
            'DocTitle',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=22,
            leading=26,
            textColor=navy,
            spaceAfter=6
        )
        
        sub_style = ParagraphStyle(
            'DocSub',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=11,
            leading=14,
            textColor=gray_sub,
            spaceAfter=14
        )

        h2_style = ParagraphStyle(
            'Heading2Custom',
            parent=styles['Heading2'],
            fontName='Helvetica-Bold',
            fontSize=15,
            leading=19,
            textColor=navy,
            spaceBefore=14,
            spaceAfter=6
        )

        h3_style = ParagraphStyle(
            'Heading3Custom',
            parent=styles['Heading3'],
            fontName='Helvetica-Bold',
            fontSize=12,
            leading=16,
            textColor=teal,
            spaceBefore=10,
            spaceAfter=4
        )

        body_style = ParagraphStyle(
            'BodyCustom',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=10,
            leading=15,
            textColor=dark_text,
            spaceAfter=8
        )

        bullet_style = ParagraphStyle(
            'BulletCustom',
            parent=body_style,
            leftIndent=15,
            firstLineIndent=-10,
            spaceAfter=4
        )

        quote_style = ParagraphStyle(
            'QuoteCustom',
            parent=body_style,
            fontName='Helvetica-Oblique',
            leftIndent=15,
            rightIndent=15,
            textColor=navy,
            spaceBefore=6,
            spaceAfter=6
        )

        elements = []
        
        # Header banner
        elements.append(Paragraph("Smart Lecture Assistant — AI Study Notes", sub_style))
        elements.append(Paragraph(_format_markdown_for_reportlab(title), title_style))
        elements.append(Paragraph(f"Subject: <b>{_format_markdown_for_reportlab(subject)}</b>", sub_style))
        elements.append(HRFlowable(width="100%", thickness=1.5, color=teal, spaceBefore=4, spaceAfter=14))

        # Parse markdown lines into styled elements
        for line in content_markdown.splitlines():
            line_s = line.strip()
            if not line_s:
                elements.append(Spacer(1, 4))
                continue
                
            if line_s.startswith("# "):
                elements.append(Paragraph(_format_markdown_for_reportlab(line_s[2:]), title_style))
            elif line_s.startswith("## "):
                elements.append(Paragraph(_format_markdown_for_reportlab(line_s[3:]), h2_style))
            elif line_s.startswith("### "):
                elements.append(Paragraph(_format_markdown_for_reportlab(line_s[4:]), h3_style))
            elif line_s.startswith("---"):
                elements.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#CBD5E1"), spaceBefore=6, spaceAfter=6))
            elif line_s.startswith("> "):
                elements.append(Paragraph(_format_markdown_for_reportlab(line_s[2:]), quote_style))
            elif line_s.startswith("- ") or line_s.startswith("* "):
                elements.append(Paragraph(f"&bull; {_format_markdown_for_reportlab(line_s[2:])}", bullet_style))
            else:
                elements.append(Paragraph(_format_markdown_for_reportlab(line_s), body_style))

        doc.build(elements)
        buffer.seek(0)
        return buffer

    @staticmethod
    def generate_questions_pdf(title: str, subject: str, questions: List[Dict[str, Any]]) -> BytesIO:
        """Generates a professional PDF for practice questions with solutions and marking explanations."""
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=54,
            leftMargin=54,
            topMargin=54,
            bottomMargin=54
        )
        
        styles = getSampleStyleSheet()
        navy = colors.HexColor("#172B4D")
        teal = colors.HexColor("#20B8A6")
        dark_text = colors.HexColor("#1E293B")
        gray_sub = colors.HexColor("#64748B")

        title_style = ParagraphStyle('QTitle', fontName='Helvetica-Bold', fontSize=20, leading=24, textColor=navy, spaceAfter=6)
        sub_style = ParagraphStyle('QSub', fontName='Helvetica', fontSize=10, leading=14, textColor=gray_sub, spaceAfter=12)
        q_num_style = ParagraphStyle('QNum', fontName='Helvetica-Bold', fontSize=12, leading=16, textColor=navy, spaceBefore=12, spaceAfter=4)
        body_style = ParagraphStyle('QBody', fontName='Helvetica', fontSize=10, leading=14, textColor=dark_text, spaceAfter=6)
        opt_style = ParagraphStyle('QOpt', fontName='Helvetica', fontSize=9.5, leading=14, textColor=dark_text, leftIndent=12, spaceAfter=2)
        ans_style = ParagraphStyle('QAns', fontName='Helvetica-Bold', fontSize=10, leading=14, textColor=teal, spaceBefore=4, spaceAfter=2)
        exp_style = ParagraphStyle('QExp', fontName='Helvetica-Oblique', fontSize=9.5, leading=13, textColor=gray_sub, spaceAfter=10)

        elements = []
        elements.append(Paragraph(f"Smart Lecture Assistant — Practice Assessment", sub_style))
        elements.append(Paragraph(f"Questions &amp; Answers: {_format_markdown_for_reportlab(title)}", title_style))
        elements.append(Paragraph(f"Subject: <b>{_format_markdown_for_reportlab(subject)}</b> | Total Questions: {len(questions)}", sub_style))
        elements.append(HRFlowable(width="100%", thickness=1.5, color=teal, spaceBefore=4, spaceAfter=14))

        for idx, q in enumerate(questions, 1):
            q_text = _format_markdown_for_reportlab(q.get("question", ""))
            diff = q.get("difficulty", "medium").capitalize()
            q_type = q.get("question_type", "").replace("_", " ").title()
            
            elements.append(Paragraph(f"Question {idx} ({diff} - {q_type})", q_num_style))
            elements.append(Paragraph(q_text, body_style))
            
            options = q.get("options")
            if options and isinstance(options, list):
                for opt in options:
                    elements.append(Paragraph(_format_markdown_for_reportlab(str(opt)), opt_style))
                elements.append(Spacer(1, 4))
                
            elements.append(Paragraph(f"Correct Answer: {_format_markdown_for_reportlab(str(q.get('correct_answer')))}", ans_style))
            if q.get("explanation"):
                elements.append(Paragraph(f"Explanation: {_format_markdown_for_reportlab(str(q.get('explanation')))}", exp_style))
            
            elements.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#E2E8F0"), spaceBefore=6, spaceAfter=10))

        doc.build(elements)
        buffer.seek(0)
        return buffer

export_service = ExportService()
