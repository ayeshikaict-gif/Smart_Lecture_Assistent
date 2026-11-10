import os
import json
import datetime
from app.database import SessionLocal, engine, Base
from app.models.user import User
from app.models.lecture import Lecture
from app.models.transcript import Transcript, TranscriptSegment
from app.models.note import Note
from app.models.question import Question
from app.models.activity import UserActivity
from app.core.security import get_password_hash

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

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

        # Helper to create audio placeholder
        def create_audio_file(filename: str):
            path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads", "audio", f"{student.id}_{filename}")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            if not os.path.exists(path):
                with open(path, "wb") as f:
                    f.write(b"ID3\x03\x00\x00\x00\x00\x00#TSSE\x00\x00\x00\x0f\x00\x00\x03Lavf58.29.100\x00")
            return path

        # -------------------------------------------------------------
        # LESSON 1: Distributed Consensus & Raft Protocol
        # -------------------------------------------------------------
        lec1 = db.query(Lecture).filter(Lecture.user_id == student.id, Lecture.title == "Distributed Consensus & Raft Protocol").first()
        if not lec1:
            audio_p1 = create_audio_file("raft_protocol.mp3")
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
                audio_filename="raft_protocol.mp3",
                audio_path=audio_p1,
                audio_size_bytes=14200000,
                audio_duration_seconds=360.0,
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
                    "segment_index": 1, "start_time": 0.0, "end_time": 35.0, "speaker": "Prof. Miller", "slide_reference": 1,
                    "text": "Good morning everyone. Today we are diving into consensus and the Raft protocol. If you want to build resilient cloud architectures, you must understand how nodes agree on state."
                },
                {
                    "segment_index": 2, "start_time": 35.0, "end_time": 85.0, "speaker": "Prof. Miller", "slide_reference": 1,
                    "text": "Look at Slide 1. The slide lists partitions, latency, and crashes. An exam tip that isn't on the slide: Paxos was historically notoriously hard to implement. Raft was explicitly designed around understandability and formal leader election."
                },
                {
                    "segment_index": 3, "start_time": 85.0, "end_time": 150.0, "speaker": "Prof. Miller", "slide_reference": 2,
                    "text": "Moving to Slide 2, we have Follower, Candidate, and Leader. Notice randomized election timeouts (150ms to 300ms). Why randomized? If all nodes timeout at the exact same instant, they all vote for themselves and cause split votes repeatedly."
                },
                {
                    "segment_index": 4, "start_time": 150.0, "end_time": 230.0, "speaker": "Prof. Miller", "slide_reference": 3,
                    "text": "On Slide 3, Log Replication. When is an entry safe? An entry is committed only when the leader receives acknowledgement from a majority of nodes. Once committed, Raft guarantees the entry will never be overwritten."
                },
                {
                    "segment_index": 5, "start_time": 230.0, "end_time": 310.0, "speaker": "Prof. Miller", "slide_reference": 4,
                    "text": "Slide 4 is crucial for exams. In a 5-node cluster, if 2 nodes are partitioned off, the 3-node partition still has majority and continues serving writes. The 2-node partition cannot commit entries without quorum, avoiding split-brain."
                }
            ]
            t1 = Transcript(lecture_id=lec1.id, full_text=" ".join([s["text"] for s in t1_segs]), language="en", word_count=215)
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
        lec2 = db.query(Lecture).filter(Lecture.user_id == student.id, Lecture.title == "Database Indexing & B+ Trees Explained").first()
        if not lec2:
            audio_p2 = create_audio_file("b_plus_trees.mp3")
            slides2 = [
                {
                    "page": 1,
                    "title": "Why Indexing Matters in Databases",
                    "text": "Database Indexing\nFull table scans vs index lookups.\nDisk I/O cost reduction.",
                    "bullet_points": [
                        "Linear search requires scanning all $O(N)$ data pages on disk",
                        "Indexing creates auxiliary structures to accelerate search",
                        "Primary goal: minimize disk I/O operations"
                    ]
                },
                {
                    "page": 2,
                    "title": "B+ Tree Data Structure Properties",
                    "text": "B+ Trees\nBalanced search tree.\nData pointers stored only in leaf nodes.\nLeaves linked sequentially.",
                    "bullet_points": [
                        "Self-balancing search tree with high fan-out (order $M$)",
                        "Internal nodes store keys and page pointers only",
                        "Leaf nodes store actual record pointers and are linked sequentially"
                    ]
                },
                {
                    "page": 3,
                    "title": "Point Queries vs Range Queries",
                    "text": "Query Execution\nPoint lookup: $O(\\log N)$.\nRange scans use leaf node linked list.",
                    "bullet_points": [
                        "Point query traverses root to leaf in $O(\\log N)$ disk reads",
                        "Range query scans leaf nodes horizontally via linked pointers",
                        "Hash indexes cannot efficiently support range queries"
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
                audio_filename="b_plus_trees.mp3",
                audio_path=audio_p2,
                audio_size_bytes=11500000,
                audio_duration_seconds=300.0,
                slide_filename="db_indexing_b_trees.pdf",
                slide_page_count=3,
                slide_extracted_text=json.dumps(slides2),
                status="completed",
                progress=100
            )
            db.add(lec2)
            db.commit()
            db.refresh(lec2)

            t2_segs = [
                {
                    "segment_index": 1, "start_time": 0.0, "end_time": 45.0, "speaker": "Dr. Watson", "slide_reference": 1,
                    "text": "Welcome class. Today we discuss database indexing. Why do we need indexes? Without an index, the database must read every single block on disk, which is painfully slow for millions of rows."
                },
                {
                    "segment_index": 2, "start_time": 45.0, "end_time": 110.0, "speaker": "Dr. Watson", "slide_reference": 2,
                    "text": "Look at Slide 2. Why don't we use standard Red-Black or AVL trees? In an exam, write this down: Binary trees have low fan-out, resulting in tall trees and multiple disk seeks. B+ trees have high fan-out with hundreds of keys per node, keeping tree height under 3 to 4 levels."
                },
                {
                    "segment_index": 3, "start_time": 110.0, "end_time": 180.0, "speaker": "Dr. Watson", "slide_reference": 3,
                    "text": "Slide 3 highlights the real beauty of B+ trees: the leaves form a doubly linked list. When you run `WHERE age BETWEEN 20 AND 30`, you find 20 in logarithmic time and simply walk the leaves horizontally. Hash indexes completely fail here."
                }
            ]
            t2 = Transcript(lecture_id=lec2.id, full_text=" ".join([s["text"] for s in t2_segs]), language="en", word_count=175)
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

## 1. High Fan-out & Disk Architecture
- Disks read in whole blocks (e.g. 4KB / 8KB).
- B+ tree nodes match disk page sizes, packing hundreds of keys into a single block.
- Tree depth stays shallow ($h \\le 4$), guaranteeing at most 3-4 I/O operations for billions of rows.

## 2. Range Query Advantage
- Internal nodes only guide search.
- All actual record pointers reside in leaf nodes connected as a linked list.
- Enables lightning-fast horizontal scans without re-traversing the root.""",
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
        lec3 = db.query(Lecture).filter(Lecture.user_id == student.id, Lecture.title == "Neural Networks & Backpropagation").first()
        if not lec3:
            audio_p3 = create_audio_file("neural_networks.mp3")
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
                },
                {
                    "page": 2,
                    "title": "The Backpropagation Algorithm",
                    "text": "Backpropagation\nChain rule of calculus.\nGradient descent weight updates.\nLoss minimization.",
                    "bullet_points": [
                        "Forward pass computes predictions and loss $\\mathcal{L}$",
                        "Backward pass applies chain rule to compute $\\frac{\\partial \\mathcal{L}}{\\partial W}$",
                        "Weights updated in opposite direction of gradient: $W \\leftarrow W - \\eta \\nabla W$"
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
                audio_filename="neural_networks.mp3",
                audio_path=audio_p3,
                audio_size_bytes=9800000,
                audio_duration_seconds=280.0,
                slide_filename="neural_networks_slides.pdf",
                slide_page_count=2,
                slide_extracted_text=json.dumps(slides3),
                status="completed",
                progress=100
            )
            db.add(lec3)
            db.commit()
            db.refresh(lec3)

            t3_segs = [
                {
                    "segment_index": 1, "start_time": 0.0, "end_time": 50.0, "speaker": "Prof. Rostova", "slide_reference": 1,
                    "text": "Hello everyone. Today we examine backpropagation. Many students find the math daunting, but it is fundamentally just the multivariable calculus chain rule applied backwards through network layers."
                },
                {
                    "segment_index": 2, "start_time": 50.0, "end_time": 130.0, "speaker": "Prof. Rostova", "slide_reference": 2,
                    "text": "Notice Slide 2. During the forward pass, activations flow left to right. Then we compute the loss. In backprop, we compute partial derivatives of loss with respect to every weight. The learning rate eta controls our step size."
                }
            ]
            t3 = Transcript(lecture_id=lec3.id, full_text=" ".join([s["text"] for s in t3_segs]), language="en", word_count=130)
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
3. **Chain Rule:** Propagate error gradients backwards:
   $$\\frac{\\partial \\mathcal{L}}{\\partial W} = \\frac{\\partial \\mathcal{L}}{\\partial a} \\cdot \\frac{\\partial a}{\\partial z} \\cdot \\frac{\\partial z}{\\partial W}$$
4. **Gradient Step:** $W \\leftarrow W - \\eta \\frac{\\partial \\mathcal{L}}{\\partial W}$.""",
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

        print("Successfully seeded multiple university lessons with audio, slides, transcripts, notes, and quiz questions!")

    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
