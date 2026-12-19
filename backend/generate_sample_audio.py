import os
import subprocess

def generate_sample_audio():
    audio_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads", "audio")
    os.makedirs(audio_dir, exist_ok=True)

    samples = [
        ("1_raft_protocol.wav", "Good morning class. Today we are discussing distributed consensus and the Raft algorithm. Make sure to understand leader election and log replication for the examination."),
        ("1_b_plus_trees.wav", "Welcome to database systems. In this lecture, we examine why database engines use B plus trees for indexing rather than binary search trees to minimize disk block seeks."),
        ("1_neural_networks.wav", "Hello everyone. Today we cover artificial neural networks and the backpropagation algorithm using the multivariable calculus chain rule.")
    ]

    for filename, text in samples:
        filepath = os.path.join(audio_dir, filename)
        # PowerShell script to synthesize speech into WAV
        ps_script = f"""
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SetOutputToWaveFile('{filepath.replace("\\", "/")}')
$synth.Speak('{text}')
$synth.Dispose()
"""
        try:
            subprocess.run(["powershell", "-NoProfile", "-Command", ps_script], check=True)
            if os.path.exists(filepath):
                print(f"Generated {filename}: {os.path.getsize(filepath)} bytes")
        except Exception as e:
            print(f"Failed to generate {filename}: {e}")

if __name__ == "__main__":
    generate_sample_audio()
