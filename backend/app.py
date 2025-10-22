from flask import Flask, request, send_file, jsonify
from playwright.sync_api import sync_playwright
import tempfile
import subprocess
import os

app = Flask(__name__)

def get_video_url_with_playwright(reel_url, cookies_str=None):
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()

        if cookies_str:
            cookies = []
            for pair in cookies_str.split(";"):
                if "=" in pair:
                    name, value = pair.strip().split("=", 1)
                    cookies.append({
                        "name": name.strip(),
                        "value": value.strip(),
                        "domain": ".instagram.com",
                        "path": "/"
                    })
            context.add_cookies(cookies)

        page = context.new_page()
        page.goto(reel_url, wait_until="networkidle")

        # Try to accept cookie dialog
        try:
            page.locator("button:has-text('Accept all')").click(timeout=2000)
        except:
            pass

        # timeout
        page.wait_for_timeout(2000)
        video = page.query_selector("video")

        if not video:
            browser.close()
            raise Exception("Could not find video element (maybe login required).")

        src = video.get_attribute("src")
        browser.close()
        return src


@app.route("/download", methods=["POST"])
def download_audio():
    data = request.get_json()
    url = data.get("url")
    cookie = data.get("cookie", "")

    if not url:
        return jsonify({"error": "No URL provided"}), 400

    try:
        video_url = get_video_url_with_playwright(url, cookie)
        if not video_url:
            return jsonify({"error": "Failed to extract video URL"}), 403

        #download
        tmp_video = tempfile.NamedTemporaryFile(delete=False, suffix=".mp4")
        tmp_audio = tempfile.NamedTemporaryFile(delete=False, suffix=".mp3")

        subprocess.run(["curl", "-L", video_url, "-o", tmp_video.name], check=True)

        # mp3
        subprocess.run([
            "ffmpeg", "-y", "-i", tmp_video.name, "-vn",
            "-acodec", "libmp3lame", "-q:a", "2", tmp_audio.name
        ], check=True)

        return send_file(tmp_audio.name, as_attachment=True, download_name="instagram_audio.mp3")

    except Exception as e:
        print("Error:", e)
        return jsonify({"error": str(e)}), 500
    finally:
        try:
            os.unlink(tmp_video.name)
        except:
            pass


if __name__ == "__main__":
    app.run(port=8000, debug=True)
