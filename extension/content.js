// ========================================
// MeetScribe — Content Script
// Detects Teams/Zoom meetings and shows
// a subtle indicator badge
// ========================================

(function () {
  'use strict';

  const MEETING_PATTERNS = [
    // Microsoft Teams
    { hostname: 'teams.microsoft.com', selector: '[data-tid="calling-screen"]', name: 'Teams' },
    { hostname: 'teams.live.com', selector: '[data-tid="calling-screen"]', name: 'Teams' },
    // Zoom
    { hostname: /\.zoom\.us$/, selector: '#wc-container-left', name: 'Zoom' }
  ];

  let badge = null;
  let detected = false;

  function checkForMeeting() {
    const hostname = window.location.hostname;

    for (const pattern of MEETING_PATTERNS) {
      const hostnameMatch = pattern.hostname instanceof RegExp
        ? pattern.hostname.test(hostname)
        : hostname.includes(pattern.hostname);

      if (!hostnameMatch) continue;

      // Check if in an active meeting (look for meeting UI elements)
      const meetingEl = document.querySelector(pattern.selector);
      if (meetingEl && !detected) {
        detected = true;
        showBadge(pattern.name);
        return;
      }
    }

    // Also detect by URL patterns
    const url = window.location.href;
    if (
      (url.includes('teams.microsoft.com') && url.includes('/meeting')) ||
      (url.includes('teams.live.com') && url.includes('/meeting')) ||
      (url.includes('zoom.us/wc/') || url.includes('zoom.us/j/'))
    ) {
      if (!detected) {
        detected = true;
        const platform = url.includes('zoom') ? 'Zoom' : 'Teams';
        showBadge(platform);
      }
    }
  }

  function showBadge(platform) {
    if (badge) return;

    badge = document.createElement('div');
    badge.id = 'meetscribe-badge';
    badge.innerHTML = `
      <div style="
        position: fixed;
        bottom: 20px;
        right: 20px;
        z-index: 999999;
        background: linear-gradient(135deg, #6366f1, #a855f7);
        color: white;
        padding: 8px 14px;
        border-radius: 50px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 12px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 6px;
        box-shadow: 0 4px 20px rgba(99, 102, 241, 0.4);
        cursor: pointer;
        opacity: 0;
        transform: translateY(10px);
        transition: all 0.3s ease;
      ">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/>
          <path d="M19 10v2a7 7 0 01-14 0v-2"/>
        </svg>
        MeetScribe · ${platform} detected
      </div>
    `;

    document.body.appendChild(badge);

    // Animate in
    requestAnimationFrame(() => {
      const inner = badge.querySelector('div');
      inner.style.opacity = '1';
      inner.style.transform = 'translateY(0)';
    });

    // Click to open extension popup
    badge.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'BADGE_CLICKED' });
    });

    // Auto-hide after 8 seconds
    setTimeout(() => {
      if (badge) {
        const inner = badge.querySelector('div');
        inner.style.opacity = '0';
        inner.style.transform = 'translateY(10px)';
        setTimeout(() => {
          if (badge) {
            badge.remove();
            badge = null;
          }
        }, 300);
      }
    }, 8000);
  }

  // Run detection
  // Initial check after page loads
  setTimeout(checkForMeeting, 2000);

  // Observe DOM changes for SPA navigation (Teams is a SPA)
  const observer = new MutationObserver(() => {
    if (!detected) checkForMeeting();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
})();
