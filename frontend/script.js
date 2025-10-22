async function downloadAudio() {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  const url = document.getElementById('urlInput').value.trim();
  const backendUrl = document.getElementById('backendUrl').value.trim();
  const status = document.getElementById('status');
  const button = document.getElementById('downloadBtn');

  // Reset status classes
  status.className = '';

  // Validation
  if (!url) {
    status.className = 'status-error';
    status.textContent = "❌ Please enter an Instagram URL";
    return;
  }

  if (!url.includes('instagram.com')) {
    status.className = 'status-error';
    status.textContent = "❌ Please enter a valid Instagram URL";
    return;
  }

  if (!backendUrl) {
    status.className = 'status-error';
    status.textContent = "❌ Please enter a backend URL";
    return;
  }

  // Start download
  status.className = 'status-loading';
  status.innerHTML = '<span class="spinner"></span> Downloading... This may take a moment';
  button.disabled = true;

  try {
    const response = await fetch(`${backendUrl}/download`, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url })
    });

    if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errorMsg = errorData.details || errorData.error || `Server error (${response.status})`;
    console.log('Full error details:', errorData);
    throw new Error(errorMsg);
    }

    const contentDisposition = response.headers.get('Content-Disposition');
    let filename = 'instagram_audio.mp3';
    
    if (contentDisposition) {
      const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(contentDisposition);
      if (matches != null && matches[1]) {
        filename = matches[1].replace(/['"]/g, '');
      }
    }

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(downloadUrl);
    document.body.removeChild(a);

    status.className = 'status-success';
    status.textContent = "✅ Download complete!";
    
    document.getElementById('urlInput').value = '';
    
  } catch (err) {
    console.error('Download error:', err);
    status.className = 'status-error';
    
    if (err.message.includes('Failed to fetch')) {
      status.textContent = "❌ Cannot connect to backend. Is it running?";
    } else if (err.message.includes('Authentication required')) {
      status.textContent = "❌ Authentication required. Add cookies to backend.";
    } else {
      status.textContent = "❌ Error: " + err.message;
    }
  } finally {
    button.disabled = false;
  }
}

// Prevent form submission on Enter key
document.addEventListener('DOMContentLoaded', function() {
  const inputs = document.querySelectorAll('input');
  inputs.forEach(input => {
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        downloadAudio();
        return false;
      }
    });
  });
});

const cookie = document.getElementById('cookieInput').value.trim();

const response = await fetch(`${backendUrl}/download`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ url, cookie })
});
