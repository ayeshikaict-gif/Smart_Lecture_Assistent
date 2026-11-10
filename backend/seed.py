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
from app.models.processing_job import ProcessingJob
from app.core.security import get_password_hash

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Check if user already exists
        student = db.query(User).filter(User.email == "student@university.edu").first()
        if not student:
            student = User(
                email="student@university.edu",
                full_name="Alex Morgan",
                hashed_password=get_password_hash("student123"),
                university="State University of Technology",
                faculty_or_major="Computer Science & Engineering",
                is_active=True
            )
            db.add(student)
            db.commit()
            db.refresh(student)
            print("Created student user: student@university.edu")

        # Check if sample lecture exists
        lecture = db.query(Lecture).filter(Lecture.user_id == student.id, Lecture.title == "Distributed Consensus & Raft Protocol").first()
        if not lecture:
            # Create a sample audio placeholder file
            audio_filename = "distributed_consensus_lecture.mp3"
            audio_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads", "audio", f"{student.id}_sample_{audio_filename}")
            os.makedirs(os.path.dirname(audio_path), exist_ok=True)
            if not os.path.exists(audio_path):
                # Write an empty or small valid dummy audio file so download/stream endpoints work
                with open(audio_path, "wb") as f:
                    f.write(b"ID3\x03\x00\x00\x00\x00\x00#TSSE\x00\x00\x00\x0f\x00\x00\x03Lavf58.29.100\x00")

            # Sample slides JSON
            sample_slides = [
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

            lecture = Lecture(
                user_id=student.id,
                title="Distributed Consensus & Raft Protocol",
                subject="Distributed Systems",
                lecturer_name="Prof. David Miller",
                lecture_date=datetime.date(2026, 11, 8),
                description="Comprehensive lecture exploring distributed consensus algorithms, Paxos vs Raft, leader election, log replication, and split-brain prevention under real-world network partitions.",
                audio_filename=audio_filename,
                audio_path=audio_path,
                audio_size_bytes=14200000,
                audio_duration_seconds=360.0,
                slide_filename="distributed_systems_raft_slides.pdf",
                slide_page_count=4,
                slide_extracted_text=json.dumps(sample_slides),
                status="completed",
                progress=100
            )
            db.add(lecture)
            db.commit()
            db.refresh(lecture)
            print(f"Created lecture: {lecture.title} (ID: {lecture.id})")

            # Create Transcript
            segments_data = [
                {
                    "segment_index": 1,
                    "start_time": 0.0,
                    "end_time": 35.0,
                    "speaker": "Prof. Miller",
                    "slide_reference": 1,
                    "text": "Good morning everyone. Today we are diving into one of the most foundational topics in distributed computing: consensus and the Raft protocol. If you want to build resilient cloud architectures, you must understand how nodes agree on state."
                },
                {
                    "segment_index": 2,
                    "start_time": 35.0,
                    "end_time": 85.0,
                    "speaker": "Prof. Miller",
                    "slide_reference": 1,
                    "text": "Now look at Slide 1. The slide lists three challenges: partitions, latency, and crashes. But let me emphasize an exam tip that isn't on the slide: Paxos was historically notoriously hard to implement. Raft was explicitly designed around understandability and formal leader election."
                },
                {
                    "segment_index": 3,
                    "start_time": 85.0,
                    "end_time": 150.0,
                    "speaker": "Prof. Miller",
                    "slide_reference": 2,
                    "text": "Moving to Slide 2, we have the three states: Follower, Candidate, and Leader. Notice the randomized election timeouts, typically between 150 and 300 milliseconds. Why randomized? Because if all nodes timeout at the exact same instant, they all vote for themselves and cause split votes repeatedly."
                },
                {
                    "segment_index": 4,
                    "start_time": 150.0,
                    "end_time": 230.0,
                    "speaker": "Prof. Miller",
                    "slide_reference": 3,
                    "text": "On Slide 3, we see Log Replication. A student asked earlier: when is an entry considered safe? An entry is committed only when the leader receives acknowledgement from a majority of nodes. Once committed, Raft guarantees that the entry will never be overwritten."
                },
                {
                    "segment_index": 5,
                    "start_time": 230.0,
                    "end_time": 310.0,
                    "speaker": "Prof. Miller",
                    "slide_reference": 4,
                    "text": "Slide 4 is crucial for your upcoming mid-semester exam. In a 5-node cluster, if 2 nodes are partitioned off, the 3-node partition still has majority and continues serving writes. The 2-node partition cannot elect a leader or commit entries. This completely avoids split-brain."
                },
                {
                    "segment_index": 6,
                    "start_time": 310.0,
                    "end_time": 360.0,
                    "speaker": "Prof. Miller",
                    "slide_reference": 4,
                    "text": "To summarize today's session: remember that understandability and quorum replication are Raft's superpowers. For your next tutorial, review the slide definitions alongside the verbal examples we worked through today. Thank you everyone."
                }
            ]

            full_transcript_text = " ".join([s["text"] for s in segments_data])
            transcript = Transcript(
                lecture_id=lecture.id,
                full_text=full_transcript_text,
                language="en",
                word_count=len(full_transcript_text.split())
            )
            db.add(transcript)
            db.commit()
            db.refresh(transcript)

            for s in segments_data:
                db_seg = TranscriptSegment(
                    transcript_id=transcript.id,
                    segment_index=s["segment_index"],
                    start_time=s["start_time"],
                    end_time=s["end_time"],
                    speaker=s["speaker"],
                    text=s["text"],
                    slide_reference=s["slide_reference"]
                )
                db.add(db_seg)
            db.commit()

            # Create Sample Study Notes
            note1 = Note(
                lecture_id=lecture.id,
                user_id=student.id,
                note_type="quick_summary",
                title="Quick Summary - Distributed Consensus & Raft",
                content_markdown="""# Quick Summary: Distributed Consensus & Raft Protocol
**Subject:** Distributed Systems | **Lecturer:** Prof. David Miller

## Executive Summary
This lecture introduces the foundational concepts of distributed consensus, specifically focusing on why traditional protocols like Paxos were superseded in practice by the Raft algorithm due to its primary design goal: **understandability**.

The session examines how independent servers agree on a single source of truth despite asynchronous networks, packet drops, and node crashes.

## Key Takeaways
- **Three Core States:** Every server in a Raft cluster operates as either a *Follower*, *Candidate*, or *Leader*.
- **Randomized Timeouts:** Elections use randomized timeouts (150ms - 300ms) to prevent split-vote deadlocks.
- **Quorum Safety:** Log entries are strictly committed only when replicated on a strict majority of nodes (e.g. 3 out of 5).
- **Split-Brain Immunity:** Network partitions cannot cause conflicting writes because the minority cluster cannot achieve a quorum.
- **Exam Focus:** Prof. Miller noted that exam questions frequently ask students to evaluate cluster behavior under asymmetric network partitions.""",
                is_favorite=True
            )

            note2 = Note(
                lecture_id=lecture.id,
                user_id=student.id,
                note_type="revision_notes",
                title="Exam Revision Guide - Raft Protocol",
                content_markdown="""# Exam Revision Guide: Raft Consensus Protocol
**Subject:** Distributed Systems | **Module Revision Sheet**

> **Prof. Miller's Exam Tip:** "Make sure you can draw a 5-node cluster split into 3 and 2 nodes, and clearly justify why the minority partition rejects all write requests."

---

### Must-Know Terminology
1. **Consensus:** Agreement on a shared state machine log among distributed servers.
2. **Quorum:** A strict majority defined as $\\lfloor N/2 \\rfloor + 1$. For 5 nodes, quorum is 3.
3. **Heartbeat:** Periodic empty `AppendEntries` RPC sent by the leader to suppress elections.
4. **Election Timeout:** The duration a follower waits without receiving heartbeats before declaring itself a candidate.

---

### Rapid Self-Test Checklist
- [ ] Can you explain why election timeouts must be randomized rather than fixed?
- [ ] What happens when a disconnected former leader reconnects to the cluster?
- [ ] What is the exact mathematical threshold for a majority in an $N$-node cluster?""",
                is_favorite=False
            )
            db.add_all([note1, note2])
            db.commit()

            # Create Sample Practice Questions
            q1 = Question(
                lecture_id=lecture.id,
                user_id=student.id,
                question_type="multiple_choice",
                difficulty="medium",
                question="Why does the Raft consensus algorithm use randomized election timeouts (typically 150ms to 300ms) rather than fixed timeouts?",
                options=json.dumps([
                    "A) To prevent split votes where multiple candidates simultaneously claim votes and deadlock",
                    "B) To reduce CPU consumption during peak network operations",
                    "C) To allow followers to execute arbitrary write commands directly",
                    "D) To ensure leader election occurs in strictly alphabetical order"
                ]),
                correct_answer="A) To prevent split votes where multiple candidates simultaneously claim votes and deadlock",
                explanation="As explained verbally by Prof. Miller at timestamp 01:25, if all nodes timed out at the same moment, they would all vote for themselves, causing split votes repeatedly without a winner."
            )

            q2 = Question(
                lecture_id=lecture.id,
                user_id=student.id,
                question_type="multiple_choice",
                difficulty="hard",
                question="In a 5-node Raft cluster, a network partition isolates 2 nodes on side A and 3 nodes on side B. What happens when a client sends a write request to side A?",
                options=json.dumps([
                    "A) The write fails or hangs because side A cannot achieve a quorum of 3 nodes",
                    "B) Side A processes the write and syncs with side B later",
                    "C) Side A immediately elects two simultaneous leaders",
                    "D) Both partitions crash permanently until manually restarted"
                ]),
                correct_answer="A) The write fails or hangs because side A cannot achieve a quorum of 3 nodes",
                explanation="A quorum requires at least (5/2) + 1 = 3 nodes. Because side A only has 2 nodes, it cannot achieve consensus, effectively preventing split-brain corruption."
            )

            q3 = Question(
                lecture_id=lecture.id,
                user_id=student.id,
                question_type="true_false",
                difficulty="easy",
                question="True or False: In the Raft protocol, once a log entry has been committed by a majority of nodes, it is guaranteed to never be overwritten or discarded.",
                options=json.dumps(["True", "False"]),
                correct_answer="True",
                explanation="True. Raft guarantees the Log Matching Property and Leader Completeness Property: committed entries remain permanent across all future leaders."
            )

            db.add_all([q1, q2, q3])
            db.commit()

            # Create Sample Activity Log
            db.add(UserActivity(user_id=student.id, lecture_id=lecture.id, action_type="upload_lecture", description="Uploaded lecture 'Distributed Consensus & Raft Protocol'."))
            db.add(UserActivity(user_id=student.id, lecture_id=lecture.id, action_type="transcription_complete", description="Transcription completed for 'Distributed Consensus & Raft Protocol'."))
            db.add(UserActivity(user_id=student.id, lecture_id=lecture.id, action_type="notes_generated", description="Generated Quick Summary and Revision Guide."))
            db.commit()
            print("Database seeded with sample lecture, transcript, notes, and questions.")

    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
