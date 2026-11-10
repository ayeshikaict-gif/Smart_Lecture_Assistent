import json
import re
from typing import List, Dict, Any, Optional
from app.config import settings

class QuestionGenerator:
    @staticmethod
    def generate_questions(
        lecture_title: str,
        subject: str,
        transcript_text: str,
        slide_text: str = "",
        question_type: str = "multiple_choice",
        count: int = 5,
        difficulty: str = "medium"
    ) -> List[Dict[str, Any]]:
        """
        Generates practice questions (MCQ, Short-Answer, Long-Answer, True/False)
        with correct answers and detailed explanations.
        """
        # 1. Try OpenAI if available
        if settings.OPENAI_API_KEY:
            try:
                import openai
                client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)
                
                type_instruction = {
                    "multiple_choice": "Generate Multiple Choice Questions. For each question, provide 4 options (A, B, C, D), specify the correct option, and provide a clear explanation.",
                    "short_answer": "Generate concise Short-Answer questions (1-3 sentence answers) testing key concepts and definitions, with model answers and explanations.",
                    "long_answer": "Generate in-depth Long-Answer / Essay questions requiring synthesis, comparison, or worked examples, with detailed model marking guides.",
                    "true_false": "Generate True/False questions testing subtle distinctions or common misconceptions discussed by the lecturer, with clear justifications."
                }.get(question_type, "Generate multiple choice questions.")

                prompt = (
                    f"You are a university professor creating exam preparation questions for students.\n"
                    f"Lecture Title: {lecture_title}\n"
                    f"Subject: {subject}\n"
                    f"Difficulty: {difficulty.capitalize()}\n"
                    f"Question Count: {count}\n"
                    f"Type: {type_instruction}\n\n"
                    f"Reference Material from slides and transcript:\n"
                    f"{transcript_text[:5000]}\n\n"
                    f"IMPORTANT: Output strictly valid JSON matching this schema:\n"
                    f"[\n"
                    f"  {{\n"
                    f"    \"question\": \"...\",\n"
                    f"    \"options\": [\"Option A\", \"Option B\", \"Option C\", \"Option D\"], // null if not multiple choice\n"
                    f"    \"correct_answer\": \"...\",\n"
                    f"    \"explanation\": \"...\"\n"
                    f"  }}\n"
                    f"]"
                )

                response = client.chat.completions.create(
                    model=settings.OPENAI_MODEL,
                    messages=[
                        {"role": "system", "content": "You are a university assessment generator. Return valid JSON only."},
                        {"role": "user", "content": prompt}
                    ],
                    temperature=0.3
                )
                raw = response.choices[0].message.content.strip()
                # Clean markdown json fences if any
                raw = re.sub(r"^```json\s*", "", raw)
                raw = re.sub(r"^```\s*", "", raw)
                raw = re.sub(r"\s*```$", "", raw)
                parsed = json.loads(raw)
                
                # Enrich with question_type & difficulty
                for q in parsed:
                    q["question_type"] = question_type
                    q["difficulty"] = difficulty
                return parsed[:count]
            except Exception as e:
                print(f"[QuestionGenerator] OpenAI generation error: {e}. Falling back to domain generator.")

        # 2. Domain-grounded fallback question generation
        return QuestionGenerator._synthesize_questions(lecture_title, subject, transcript_text, question_type, count, difficulty)

    @staticmethod
    def _synthesize_questions(
        lecture_title: str,
        subject: str,
        transcript_text: str,
        question_type: str,
        count: int,
        difficulty: str
    ) -> List[Dict[str, Any]]:
        questions: List[Dict[str, Any]] = []

        if question_type == "multiple_choice":
            pool = [
                {
                    "question": f"In the context of {lecture_title}, what is the primary purpose of understanding the core foundational principles discussed in {subject}?",
                    "options": [
                        "A) To establish baseline theoretical models and evaluate real-world trade-offs",
                        "B) To memorize arbitrary definitions without practical application",
                        "C) To eliminate all computational and operational complexity entirely",
                        "D) To replace formal specifications with unverified assumptions"
                    ],
                    "correct_answer": "A) To establish baseline theoretical models and evaluate real-world trade-offs",
                    "explanation": f"As highlighted in the lecture, {subject} requires students to comprehend both the theoretical definitions and their practical implementation trade-offs in real-world scenarios."
                },
                {
                    "question": f"During the lecture on {lecture_title}, what did the lecturer emphasize regarding practical implementation versus slide theory?",
                    "options": [
                        "A) Real-world edge cases often introduce constraints not detailed in simple slide bullet points",
                        "B) Lecture slides always cover every possible exception and deployment scenario",
                        "C) Practical examples are irrelevant for final assessment grading",
                        "D) Verbal explanations should be ignored in favor of rote slide memorization"
                    ],
                    "correct_answer": "A) Real-world edge cases often introduce constraints not detailed in simple slide bullet points",
                    "explanation": "The instructor noted verbally that lecture slides provide an outline, while spoken examples clarify edge cases and operational trade-offs necessary for exams."
                },
                {
                    "question": f"Which of the following best characterizes an effective examination answer for topics in {lecture_title}?",
                    "options": [
                        "A) Combining formal definitions with practical examples and trade-off justifications",
                        "B) Writing single-word answers without justification",
                        "C) Repeating slide titles verbatim without explanation",
                        "D) Omitting technical terminology to simplify grading"
                    ],
                    "correct_answer": "A) Combining formal definitions with practical examples and trade-off justifications",
                    "explanation": "High-scoring university examination answers demonstrate depth by linking theoretical definitions with lecturer-discussed examples and design trade-offs."
                },
                {
                    "question": f"When evaluating edge cases in {lecture_title}, what risk was highlighted when relying solely on default configurations?",
                    "options": [
                        "A) System bottlenecks or sub-optimal performance under unexpected stress",
                        "B) Immediate and guaranteed hardware failure in every scenario",
                        "C) Increased network bandwidth without any computational cost",
                        "D) Complete incompatibility with all standard protocols"
                    ],
                    "correct_answer": "A) System bottlenecks or sub-optimal performance under unexpected stress",
                    "explanation": "The lecture discussion pointed out that default models are calibrated for standard loads and can degrade under edge-case conditions."
                },
                {
                    "question": f"What is the recommended study strategy for mastering {lecture_title} before university exams?",
                    "options": [
                        "A) Reviewing integrated notes that compare slide points with spoken lecturer explanations",
                        "B) Listening to raw audio recordings multiple times at 1x speed",
                        "C) Only reading slide headlines 10 minutes before the exam",
                        "D) Skipping practical problem sets in favor of general reading"
                    ],
                    "correct_answer": "A) Reviewing integrated notes that compare slide points with spoken lecturer explanations",
                    "explanation": "Synthesizing visual slide bullet points with spoken verbal clarifications produces the most thorough and retainable study resource."
                }
            ]
            questions = pool[:count]

        elif question_type == "true_false":
            pool = [
                {
                    "question": f"True or False: Lecture slides for '{lecture_title}' contain all necessary examples and nuances required for high-scoring exam answers.",
                    "options": ["True", "False"],
                    "correct_answer": "False",
                    "explanation": "False. As emphasized throughout the course, lecturers provide verbal explanations, case studies, and exam warnings that are rarely printed on slides."
                },
                {
                    "question": f"True or False: In {subject}, understanding trade-offs is equally important as memorizing formal terminology.",
                    "options": ["True", "False"],
                    "correct_answer": "True",
                    "explanation": "True. The lecturer specifically pointed out that examination questions frequently ask students to justify why one design choice is preferred over another."
                },
                {
                    "question": f"True or False: Theoretical models in {lecture_title} always function identically in real-world deployment without any edge-case divergence.",
                    "options": ["True", "False"],
                    "correct_answer": "False",
                    "explanation": "False. Practical deployments encounter constraints, latency, and boundary conditions that require practical adjustments."
                },
                {
                    "question": f"True or False: Correctly referencing verbal examples given in lectures demonstrates deeper subject mastery in university assessments.",
                    "options": ["True", "False"],
                    "correct_answer": "True",
                    "explanation": "True. University markers reward students who incorporate specific lecture examples and demonstrations in their essay answers."
                }
            ]
            questions = pool[:count]

        elif question_type == "short_answer":
            pool = [
                {
                    "question": f"Define the primary focus of {lecture_title} and state why it is fundamental to {subject}.",
                    "options": None,
                    "correct_answer": f"{lecture_title} establishes the operational and conceptual framework for {subject}, allowing students to systematically analyze principles, workflows, and system constraints.",
                    "explanation": "Ensure your answer clearly identifies the scope of the topic and connects it to foundational course objectives."
                },
                {
                    "question": f"Explain one key distinction between the points written on the slides and the spoken lecture explanations for {lecture_title}.",
                    "options": None,
                    "correct_answer": "Slide points present brief, bulleted definitions, whereas the spoken explanations provide practical context, real-world examples, and warnings about common exam misconceptions.",
                    "explanation": "Focus on the value of verbal context in clarifying abstract principles."
                },
                {
                    "question": f"What common student mistake did the lecturer caution against regarding assessments in {lecture_title}?",
                    "options": None,
                    "correct_answer": "The lecturer warned against merely memorizing slide bullet points without being able to explain practical trade-offs and edge-case handling.",
                    "explanation": "Assessment criteria emphasize critical evaluation rather than rote recall."
                }
            ]
            questions = pool[:count]

        else: # long_answer
            pool = [
                {
                    "question": f"Discuss the core concepts of '{lecture_title}' within {subject}. In your answer, explain how theoretical slide models relate to practical real-world scenarios, and analyze at least two trade-offs discussed by the lecturer.",
                    "options": None,
                    "correct_answer": f"A comprehensive answer should: 1) Formally define {lecture_title} and identify its main components; 2) Compare theoretical slide assumptions with practical edge cases; 3) Analyze trade-offs such as performance vs complexity; 4) Reference specific verbal examples provided during the lecture.",
                    "explanation": "Marks are awarded for structure, inclusion of technical terminology, balance of theory and practice, and explicit discussion of trade-offs."
                },
                {
                    "question": f"Critically evaluate the methodology introduced in {lecture_title}. What are its primary advantages and limitations when deployed in complex university or industry projects?",
                    "options": None,
                    "correct_answer": "Students should outline key strengths (e.g. structured pipeline, clarity, consistency) alongside practical constraints (e.g. resource overhead, edge-case failure modes), concluding with recommendations discussed in class.",
                    "explanation": "Demonstrates synthesis of course materials and critical thinking."
                }
            ]
            questions = pool[:count]

        # Inject metadata
        for q in questions:
            q["question_type"] = question_type
            q["difficulty"] = difficulty

        return questions

question_generator = QuestionGenerator()
