import os
import json
import datetime
from app.database import SessionLocal, engine, Base
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.models.note import Note
from app.models.question import Question
from app.core.security import get_password_hash
from generate_sample_audio import generate_sample_audio

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # Ensure real voice audio files are generated on disk
    generate_sample_audio()

    try:
        # 1. Ensure Student User
        student = db.query(User).filter(User.email == "student@university.edu").first()
        if not student:
            student = User(
                email="student@university.edu",
                full_name="Alex Morgan",
                hashed_password=get_password_hash("student123"),
                university="University Faculty of Engineering",
                faculty_or_major="Computer Science",
                is_active=True
            )
            db.add(student)
            db.commit()
            db.refresh(student)

        audio_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads", "audio")

        # -------------------------------------------------------------
        # LESSON 1: Distributed Consensus & Raft Protocol
        # -------------------------------------------------------------
        lec1_path = os.path.join(audio_dir, "1_raft_protocol.wav")
        lec1 = db.query(Lecture).filter(Lecture.user_id == student.id, Lecture.title == "Distributed Consensus & Raft Protocol").first()
        if lec1:
            lec1.audio_filename = "1_raft_protocol.wav"
            lec1.audio_path = lec1_path
            lec1.audio_size_bytes = os.path.getsize(lec1_path) if os.path.exists(lec1_path) else 521616
            lec1.audio_duration_seconds = 12.0
            db.commit()
        else:
            slides1 = [
                {
                    "page": 1,
                    "title": "Introduction to Distributed Consensus",
                    "text": "Distributed Consensus\nEnsuring consistent state across multiple independent nodes.\nChallenges: Network partitions, latency, node crashes.",
                    "bullet_points": [
                        "Ensuring consistent state across multiple independent nodes",
                        "Fault-tolerant state machine replication",
                        "Challenges: Network partitions, latency, node crashes"
                    ]
                },
                {
                    "page": 2,
                    "title": "Raft Algorithm Roles & States",
                    "text": "Raft Protocol\nLeader, Follower, Candidate.\nHeartbeats and randomized election timeouts.",
                    "bullet_points": [
                        "Three Server Roles: Leader, Follower, Candidate",
                        "Heartbeats periodically sent by the Leader",
                        "Randomized Election Timeouts (150ms - 300ms)"
                    ]
                },
                {
                    "page": 3,
                    "title": "Log Replication & Safety Guarantees",
                    "text": "Log Replication\nAppendEntries RPC.\nCommit rule: entry replicated on a majority of nodes.",
                    "bullet_points": [
                        "Client sends commands to Leader",
                        "Leader appends command to local log and sends AppendEntries RPC",
                        "Committed once safely replicated on a majority (quorum)"
                    ]
                },
                {
                    "page": 4,
                    "title": "Handling Network Partitions (Split-Brain)",
                    "text": "Network Partitions\nMajority partition continues.\nMinority partition cannot elect a leader or commit entries.",
                    "bullet_points": [
                        "Split-brain prevention via strict quorum rules",
                        "Majority partition continues service normally",
                        "Minority partition cannot commit entries without quorum"
                    ]
                }
            ]

            lec1 = Lecture(
                user_id=student.id,
                title="Distributed Consensus & Raft Protocol",
                subject="Distributed Systems",
                lecturer_name="Prof. David Miller",
                lecture_date=datetime.date(2026, 11, 8),
                description="Consensus algorithms, leader election, log replication, and split-brain prevention under network partitions.",
                audio_filename="1_raft_protocol.wav",
                audio_path=lec1_path,
                audio_size_bytes=os.path.getsize(lec1_path) if os.path.exists(lec1_path) else 521616,
                audio_duration_seconds=12.0,
                slide_filename="distributed_systems_raft_slides.pdf",
                slide_page_count=4,
                slide_extracted_text=json.dumps(slides1),
                status="completed",
                progress=100
            )
            db.add(lec1)
            db.commit()
            db.refresh(lec1)

            t1_segs = [
                {
                    "segment_index": 1, "start_time": 0.0, "end_time": 3.0, "speaker": "Prof. Miller", "slide_reference": 1,
                    "text": "Good morning class. Today we are discussing distributed consensus and the Raft algorithm."
                },
                {
                    "segment_index": 2, "start_time": 3.0, "end_time": 7.0, "speaker": "Prof. Miller", "slide_reference": 2,
                    "text": "Make sure to understand leader election and log replication for the examination."
                },
                {
                    "segment_index": 3, "start_time": 7.0, "end_time": 12.0, "speaker": "Prof. Miller", "slide_reference": 4,
                    "text": "Raft uses randomized election timeouts to avoid split-vote deadlocks and strict quorums to prevent split-brain."
                }
            ]
            t1 = Transcript(lecture_id=lec1.id, full_text=" ".join([s["text"] for s in t1_segs]), language="en", word_count=len(" ".join([s["text"] for s in t1_segs]).split()))
            db.add(t1)
            db.commit()
            db.refresh(t1)
            for s in t1_segs:
                db.add(TranscriptSegment(transcript_id=t1.id, **s))

            db.add(Note(
                lecture_id=lec1.id, user_id=student.id, note_type="detailed_notes",
                title="Detailed Study Notes - Raft Consensus",
                content_markdown="""# Comprehensive Study Notes: Raft Consensus Protocol
**Subject:** Distributed Systems | **Lecturer:** Prof. David Miller

## 1. Core Principles
Raft decomposes consensus into explicit sub-problems:
- **Leader Election:** Exactly one leader active at any term.
- **Log Replication:** Leader accepts commands and propagates them to followers via `AppendEntries`.
- **Safety:** Committed entries are durable and guaranteed across all future terms.

## 2. Spoken Insights & Exam Tips
- **Randomized Timeouts:** Essential verbal point—prevents split votes.
- **Quorum Rule:** Requires $\\lfloor N/2 \\rfloor + 1$ nodes. A 2-node minority in a 5-node cluster cannot commit data.""",
                is_favorite=True
            ))

            db.add(Question(
                lecture_id=lec1.id, user_id=student.id, question_type="multiple_choice", difficulty="medium",
                question="Why does Raft use randomized election timeouts (150ms - 300ms)?",
                options=json.dumps([
                    "A) To prevent split votes where candidates simultaneously claim votes and deadlock",
                    "B) To save energy in cloud data centers",
                    "C) To allow followers to execute write commands",
                    "D) To elect leaders alphabetically"
                ]),
                correct_answer="A) To prevent split votes where candidates simultaneously claim votes and deadlock",
                explanation="Randomizing election timeouts breaks symmetry so one candidate times out and wins election before others."
            ))
            db.commit()

        # -------------------------------------------------------------
        # LESSON 2: Database Indexing & B+ Trees Explained
        # -------------------------------------------------------------
        lec2_path = os.path.join(audio_dir, "1_b_plus_trees.wav")
        lec2 = db.query(Lecture).filter(Lecture.user_id == student.id, Lecture.title == "Database Indexing & B+ Trees Explained").first()
        if lec2:
            lec2.audio_filename = "1_b_plus_trees.wav"
            lec2.audio_path = lec2_path
            lec2.audio_size_bytes = os.path.getsize(lec2_path) if os.path.exists(lec2_path) else 513698
            lec2.audio_duration_seconds = 12.0
            db.commit()
        else:
            slides2 = [
                {
                    "page": 1,
                    "title": "Why Indexing Matters in Databases",
                    "text": "Database Indexing\nFull table scans vs index lookups.\nDisk I/O cost reduction.",
                    "bullet_points": [
                        "Linear search requires scanning all data pages on disk",
                        "Indexing creates auxiliary structures to accelerate search",
                        "Primary goal: minimize disk I/O operations"
                    ]
                },
                {
                    "page": 2,
                    "title": "B+ Tree Data Structure Properties",
                    "text": "B+ Trees\nBalanced search tree.\nData pointers stored only in leaf nodes.\nLeaves linked sequentially.",
                    "bullet_points": [
                        "Self-balancing search tree with high fan-out (order M)",
                        "Internal nodes store keys and page pointers only",
                        "Leaf nodes store actual record pointers and are linked sequentially"
                    ]
                }
            ]

            lec2 = Lecture(
                user_id=student.id,
                title="Database Indexing & B+ Trees Explained",
                subject="Database Management Systems",
                lecturer_name="Dr. Karen Watson",
                lecture_date=datetime.date(2026, 11, 7),
                description="Why databases use B+ trees instead of binary search trees, internal vs leaf nodes, and range query efficiency.",
                audio_filename="1_b_plus_trees.wav",
                audio_path=lec2_path,
                audio_size_bytes=os.path.getsize(lec2_path) if os.path.exists(lec2_path) else 513698,
                audio_duration_seconds=12.0,
                slide_filename="db_indexing_b_trees.pdf",
                slide_page_count=2,
                slide_extracted_text=json.dumps(slides2),
                status="completed",
                progress=100
            )
            db.add(lec2)
            db.commit()
            db.refresh(lec2)

            t2_segs = [
                {
                    "segment_index": 1, "start_time": 0.0, "end_time": 5.0, "speaker": "Dr. Watson", "slide_reference": 1,
                    "text": "Welcome to database systems. In this lecture, we examine why database engines use B plus trees for indexing."
                },
                {
                    "segment_index": 2, "start_time": 5.0, "end_time": 12.0, "speaker": "Dr. Watson", "slide_reference": 2,
                    "text": "We prefer B plus trees over binary search trees to maximize fan-out and minimize disk block seeks."
                }
            ]
            t2 = Transcript(lecture_id=lec2.id, full_text=" ".join([s["text"] for s in t2_segs]), language="en", word_count=len(" ".join([s["text"] for s in t2_segs]).split()))
            db.add(t2)
            db.commit()
            db.refresh(t2)
            for s in t2_segs:
                db.add(TranscriptSegment(transcript_id=t2.id, **s))

            db.add(Note(
                lecture_id=lec2.id, user_id=student.id, note_type="detailed_notes",
                title="Detailed Study Notes - Database Indexing",
                content_markdown="""# Comprehensive Study Notes: Database Indexing & B+ Trees
**Subject:** Database Management Systems | **Lecturer:** Dr. Karen Watson

## High Fan-out & Disk Architecture
- Disks read in whole blocks (e.g. 4KB / 8KB).
- B+ tree nodes match disk page sizes, packing hundreds of keys into a single block.
- Tree depth stays shallow ($h \\le 4$), minimizing disk seeks.""",
                is_favorite=True
            ))

            db.add(Question(
                lecture_id=lec2.id, user_id=student.id, question_type="multiple_choice", difficulty="medium",
                question="Why are B+ Trees preferred over Binary Search Trees (BST) for disk-based database indexes?",
                options=json.dumps([
                    "A) B+ Trees have a high fan-out, minimizing the tree height and disk I/O operations",
                    "B) Binary search trees consume less memory on disk",
                    "C) BSTs do not support key sorting",
                    "D) B+ Trees eliminate the need for primary keys"
                ]),
                correct_answer="A) B+ Trees have a high fan-out, minimizing the tree height and disk I/O operations",
                explanation="Because disk access is slow, high fan-out keeps tree height to 3 or 4 levels, requiring minimal disk reads."
            ))
            db.commit()

        # -------------------------------------------------------------
        # LESSON 3: Neural Networks & Backpropagation
        # -------------------------------------------------------------
        lec3_path = os.path.join(audio_dir, "1_neural_networks.wav")
        lec3 = db.query(Lecture).filter(Lecture.user_id == student.id, Lecture.title == "Neural Networks & Backpropagation").first()
        if lec3:
            lec3.audio_filename = "1_neural_networks.wav"
            lec3.audio_path = lec3_path
            lec3.audio_size_bytes = os.path.getsize(lec3_path) if os.path.exists(lec3_path) else 411390
            lec3.audio_duration_seconds = 10.0
            db.commit()
        else:
            slides3 = [
                {
                    "page": 1,
                    "title": "Perceptrons & Multi-Layer Perceptrons",
                    "text": "Artificial Neural Networks\nLinear separability limitation.\nMulti-layer architectures with non-linear activation functions.",
                    "bullet_points": [
                        "Single perceptrons cannot solve non-linear problems like XOR",
                        "Multi-layer perceptrons (MLP) introduce hidden layers",
                        "Non-linear activation functions (ReLU, Sigmoid, Tanh)"
                    ]
                }
            ]

            lec3 = Lecture(
                user_id=student.id,
                title="Neural Networks & Backpropagation",
                subject="Artificial Intelligence",
                lecturer_name="Prof. Elena Rostova",
                lecture_date=datetime.date(2026, 11, 5),
                description="Architecture of multi-layer perceptrons, forward propagation, calculus chain rule, and gradient descent weight updates.",
                audio_filename="1_neural_networks.wav",
                audio_path=lec3_path,
                audio_size_bytes=os.path.getsize(lec3_path) if os.path.exists(lec3_path) else 411390,
                audio_duration_seconds=10.0,
                slide_filename="neural_networks_slides.pdf",
                slide_page_count=1,
                slide_extracted_text=json.dumps(slides3),
                status="completed",
                progress=100
            )
            db.add(lec3)
            db.commit()
            db.refresh(lec3)

            t3_segs = [
                {
                    "segment_index": 1, "start_time": 0.0, "end_time": 10.0, "speaker": "Prof. Rostova", "slide_reference": 1,
                    "text": "Hello everyone. Today we cover artificial neural networks and the backpropagation algorithm using the multivariable calculus chain rule."
                }
            ]
            t3 = Transcript(lecture_id=lec3.id, full_text=" ".join([s["text"] for s in t3_segs]), language="en", word_count=len(" ".join([s["text"] for s in t3_segs]).split()))
            db.add(t3)
            db.commit()
            db.refresh(t3)
            for s in t3_segs:
                db.add(TranscriptSegment(transcript_id=t3.id, **s))

            db.add(Note(
                lecture_id=lec3.id, user_id=student.id, note_type="detailed_notes",
                title="Detailed Study Notes - Neural Networks",
                content_markdown="""# Neural Networks & Backpropagation
**Subject:** Artificial Intelligence | **Lecturer:** Prof. Elena Rostova

## Key Mathematical Pipeline
1. **Forward Pass:** Compute $z = W x + b$ and activation $a = \\sigma(z)$.
2. **Loss Computation:** $\\mathcal{L}(y, \\hat{y})$ measures prediction error.
3. **Chain Rule:** Propagate error gradients backwards.
4. **Gradient Step:** $W \\leftarrow W - \\eta \\nabla W$.""",
                is_favorite=True
            ))

            db.add(Question(
                lecture_id=lec3.id, user_id=student.id, question_type="true_false", difficulty="easy",
                question="True or False: Backpropagation is fundamentally an efficient application of the calculus chain rule to calculate gradients in reverse from the output layer to input layer.",
                options=json.dumps(["True", "False"]),
                correct_answer="True",
                explanation="True. Backprop uses the chain rule to recursively compute gradient of loss with respect to each weight."
            ))
            db.commit()

        print("Database updated with real, authentic audio files on disk!")

    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
