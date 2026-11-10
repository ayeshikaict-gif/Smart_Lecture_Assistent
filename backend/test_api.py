import sys
sys.path.insert(0, "backend")

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_full_pipeline():
    print("\n--- 1. Testing Root & Health ---")
    res = client.get("/")
    assert res.status_code == 200, f"Root failed: {res.text}"
    print("[PASS] Root endpoint:", res.json())

    print("\n--- 2. Testing Authentication ---")
    login_res = client.post("/api/auth/login-json", json={
        "email": "student@university.edu",
        "password": "student123"
    })
    assert login_res.status_code == 200, f"Login failed: {login_res.text}"
    token_data = login_res.json()
    token = token_data["access_token"]
    user = token_data["user"]
    print(f"[PASS] Logged in as: {user['full_name']} ({user['email']})")

    headers = {"Authorization": f"Bearer {token}"}

    print("\n--- 3. Testing Dashboard Statistics ---")
    stats_res = client.get("/api/stats/dashboard", headers=headers)
    assert stats_res.status_code == 200, f"Stats failed: {stats_res.text}"
    stats = stats_res.json()
    print("[PASS] Real Database Stats:", stats)
    assert stats["total_lectures"] >= 1
    assert stats["total_study_notes"] >= 1
    assert stats["generated_questions"] >= 1

    print("\n--- 4. Testing Lecture Management ---")
    lectures_res = client.get("/api/lectures", headers=headers)
    assert lectures_res.status_code == 200
    lectures = lectures_res.json()
    assert len(lectures) >= 1
    lecture = lectures[0]
    print(f"[PASS] Retrieved lecture: {lecture['title']} - Status: {lecture['status']}")

    print("\n--- 5. Testing Transcript & Clickable Timestamps ---")
    trans_res = client.get(f"/api/transcripts/lecture/{lecture['id']}", headers=headers)
    assert trans_res.status_code == 200
    transcript = trans_res.json()
    print(f"[PASS] Transcript word count: {transcript['word_count']} across {len(transcript['segments'])} segments")
    first_seg = transcript['segments'][0]
    print(f"  First segment: [{first_seg['start_time']}s - {first_seg['end_time']}s] '{first_seg['text'][:60]}...'")

    print("\n--- 6. Testing Transcript Segment Editing ---")
    edit_res = client.put(f"/api/transcripts/segment/{first_seg['id']}", headers=headers, json={
        "text": first_seg['text'] + " (Verified by student)."
    })
    assert edit_res.status_code == 200
    print("[PASS] Successfully edited transcript segment")

    print("\n--- 7. Testing Slide Content vs Spoken Explanation Integration (Core Differentiating Feature) ---")
    comp_res = client.get(f"/api/comparison/lecture/{lecture['id']}", headers=headers)
    assert comp_res.status_code == 200
    comp = comp_res.json()
    print(f"[PASS] Compared {len(comp['items'])} slides with spoken audio:")
    for item in comp["items"][:2]:
        print(f"  Slide {item['slide_number']}: '{item['slide_title']}'")
        print(f"    - Verbal Additions Detected: {item['has_additional_spoken_detail']}")
        print(f"    - Combined Synthesis: {item['combined_notes'][:80]}...")

    print("\n--- 8. Testing Study Notes Generation & PDF Export ---")
    note_gen_res = client.post(f"/api/notes/generate/{lecture['id']}", headers=headers, json={
        "note_type": "detailed_notes"
    })
    assert note_gen_res.status_code == 201
    new_note = note_gen_res.json()
    print(f"[PASS] Generated note: {new_note['title']}")

    # Test PDF export
    pdf_res = client.get(f"/api/notes/{new_note['id']}/export/pdf", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers.get("content-type") == "application/pdf"
    assert len(pdf_res.content) > 500
    print(f"[PASS] Exported formatted PDF: {len(pdf_res.content)} bytes")

    print("\n--- 9. Testing Questions Generation & Interactive Quiz ---")
    q_gen_res = client.post(f"/api/questions/generate/{lecture['id']}", headers=headers, json={
        "question_type": "multiple_choice",
        "count": 2,
        "difficulty": "medium"
    })
    assert q_gen_res.status_code == 201
    created_qs = q_gen_res.json()
    print(f"[PASS] Generated {len(created_qs)} practice questions")

    # Test student answering question
    target_q = created_qs[0]
    attempt_res = client.post("/api/questions/attempt", headers=headers, json={
        "question_id": target_q["id"],
        "user_answer": target_q["correct_answer"]
    })
    assert attempt_res.status_code == 200
    result = attempt_res.json()
    print(f"[PASS] Quiz attempt evaluation: Correct={result['is_correct']}, Explanation={result['explanation'][:60]}...")

    print("\n--- 10. Testing AI Study Assistant (RAG Chatbot with Citations) ---")
    chat_res = client.post(f"/api/chat/lecture/{lecture['id']}", headers=headers, json={
        "content": "What did the lecturer explain about randomized election timeouts?"
    })
    assert chat_res.status_code == 200
    chat_data = chat_res.json()
    asst_msg = chat_data["assistant_message"]
    print(f"[PASS] AI Assistant Response:\n{asst_msg['content'][:150]}...")
    if asst_msg["citations"]:
        print(f"  Citations ({len(asst_msg['citations'])}): {[c['label'] for c in asst_msg['citations']]}")

    print("\n--- 11. Testing Global Search ---")
    search_res = client.get("/api/search?q=consensus", headers=headers)
    assert search_res.status_code == 200
    search_data = search_res.json()
    print(f"[PASS] Search returned {search_data['count']} matches for 'consensus'")

    print("\n========================================================")
    print("ALL 11 BACKEND PIPELINE TESTS PASSED WITH 100% SUCCESS!")
    print("========================================================")

if __name__ == "__main__":
    test_full_pipeline()
