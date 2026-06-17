document.addEventListener('DOMContentLoaded', () => {
    // State management
    let releaseNotes = [];
    let currentCategory = 'All';
    let searchQuery = '';
    let selectedNoteId = null;
    let selectedText = '';

    // DOM Elements
    const feedContainer = document.getElementById('feed-container');
    const refreshBtn = document.getElementById('refresh-btn');
    const searchInput = document.getElementById('search-input');
    const filterTabs = document.getElementById('filter-tabs');
    const tweetBanner = document.getElementById('tweet-banner');
    const tweetBannerText = document.getElementById('tweet-banner-text');
    const tweetBannerBtn = document.getElementById('tweet-banner-btn');
    const closeBannerBtn = document.getElementById('close-banner-btn');

    // Fetch release notes from API
    async function fetchReleaseNotes(showLoading = true) {
        if (showLoading) {
            refreshBtn.classList.add('loading');
            refreshBtn.disabled = true;
            renderSkeletons();
        }

        try {
            const response = await fetch('/api/release-notes');
            if (!response.ok) {
                throw new Error('Failed to fetch release notes');
            }
            const result = await response.json();
            if (result.status === 'success') {
                releaseNotes = result.data;
                renderReleaseNotes();
            } else {
                renderError(result.message || 'An error occurred while fetching release notes.');
            }
        } catch (error) {
            console.error(error);
            renderError('Could not connect to the server. Please ensure the Flask app is running.');
        } finally {
            refreshBtn.classList.remove('loading');
            refreshBtn.disabled = false;
        }
    }

    // Render Skeletons for Loading State
    function renderSkeletons() {
        feedContainer.innerHTML = '';
        for (let i = 0; i < 3; i++) {
            const skeleton = document.createElement('div');
            skeleton.className = 'skeleton-card';
            skeleton.innerHTML = `
                <div class="skeleton-line short"></div>
                <div class="skeleton-line title"></div>
                <div class="skeleton-line long"></div>
                <div class="skeleton-line medium"></div>
            `;
            feedContainer.appendChild(skeleton);
        }
    }

    // Render Error State
    function renderError(message) {
        feedContainer.innerHTML = `
            <div class="status-container">
                <div class="status-icon">⚠️</div>
                <div class="status-title">Failed to Load Notes</div>
                <div class="status-desc">${message}</div>
                <button class="btn-primary" id="retry-btn" style="margin: 0 auto;">
                    <span>Retry Fetch</span>
                </button>
            </div>
        `;
        document.getElementById('retry-btn').addEventListener('click', () => fetchReleaseNotes(true));
    }

    // Filter and Search Logic
    function getFilteredNotes() {
        return releaseNotes.filter(note => {
            const matchesCategory = currentCategory === 'All' || note.category === currentCategory;
            const matchesSearch = note.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                  note.content.toLowerCase().includes(searchQuery.toLowerCase());
            return matchesCategory && matchesSearch;
        });
    }

    // Render Release Notes List
    function renderReleaseNotes() {
        const filtered = getFilteredNotes();
        feedContainer.innerHTML = '';

        if (filtered.length === 0) {
            feedContainer.innerHTML = `
                <div class="status-container">
                    <div class="status-icon">🔍</div>
                    <div class="status-title">No Release Notes Found</div>
                    <div class="status-desc">Try adjusting your filters or search query.</div>
                </div>
            `;
            return;
        }

        filtered.forEach(note => {
            const card = document.createElement('div');
            card.className = `note-card ${selectedNoteId === note.id ? 'selected' : ''}`;
            card.dataset.id = note.id;

            // Map categories to CSS badge classes
            let badgeClass = 'badge-general';
            if (note.category === 'Feature') badgeClass = 'badge-feature';
            else if (note.category === 'Change') badgeClass = 'badge-change';
            else if (note.category === 'Deprecation') badgeClass = 'badge-deprecation';
            else if (note.category === 'Bug Fix') badgeClass = 'badge-bugfix';

            card.innerHTML = `
                <div class="note-header">
                    <div class="note-meta">
                        <span class="badge ${badgeClass}">${note.category}</span>
                        <span class="note-date">${note.date}</span>
                    </div>
                </div>
                <h2 class="note-title">${note.title}</h2>
                <div class="note-content">${note.content}</div>
                <div class="note-footer">
                    <button class="tweet-btn" data-action="tweet-note">
                        <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                        <span>Tweet Update</span>
                    </button>
                    ${note.link ? `<a href="${note.link}" target="_blank" rel="noopener noreferrer" class="read-more-link">
                        <span>Official Docs</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>
                    </a>` : ''}
                </div>
            `;

            // Event: Selection / Highlight Card
            card.addEventListener('click', (e) => {
                // Ignore clicks on buttons or links
                if (e.target.closest('button') || e.target.closest('a')) return;
                
                document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                selectedNoteId = note.id;
            });

            // Event: Tweet Entire Update Card
            card.querySelector('[data-action="tweet-note"]').addEventListener('click', () => {
                tweetUpdate(note.title, note.link);
            });

            feedContainer.appendChild(card);
        });
    }

    // Tweet Helper
    function tweetUpdate(text, url) {
        // Truncate text if it's too long for Twitter (limit text to 200 chars to leave space for link)
        let cleanText = text.replace(/<[^>]*>/g, '').trim();
        if (cleanText.length > 200) {
            cleanText = cleanText.substring(0, 197) + '...';
        }
        
        const tweetText = `BigQuery Update: ${cleanText}`;
        const tweetUrl = url || 'https://cloud.google.com/bigquery/docs/release-notes';
        const intentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(tweetUrl)}`;
        
        window.open(intentUrl, '_blank', 'noopener,noreferrer,width=600,height=400');
    }

    // Text Selection Event Listener for Tweeting specific snippets
    document.addEventListener('selectionchange', () => {
        const selection = window.getSelection();
        const selectionStr = selection.toString().trim();

        if (selectionStr.length > 0) {
            // Check if selection is inside a note-content class
            const anchorNode = selection.anchorNode;
            if (anchorNode) {
                const parentElement = anchorNode.parentElement;
                const noteContent = parentElement.closest('.note-content');
                
                if (noteContent) {
                    const card = noteContent.closest('.note-card');
                    const noteId = card.dataset.id;
                    const note = releaseNotes.find(n => n.id === noteId);
                    
                    selectedText = selectionStr;
                    selectedNoteId = noteId;

                    // Update and show selection banner
                    tweetBannerText.textContent = `"${selectedText}"`;
                    tweetBanner.classList.add('show');
                    
                    // Update button click handler to tweet selection
                    tweetBannerBtn.onclick = () => {
                        const noteLink = note ? note.link : '';
                        tweetUpdate(selectedText, noteLink);
                    };
                    return;
                }
            }
        }
        
        // Hide banner if selection is empty (only if we didn't return early)
        // We delay it slightly so clicking the tweet button itself doesn't hide it instantly due to focus loss
    });

    // Handle clicks outside selection to hide banner
    document.addEventListener('mousedown', (e) => {
        // If clicking inside the banner or selection, don't hide it
        if (e.target.closest('#tweet-banner')) return;
        
        // Use a small timeout to let selection change complete
        setTimeout(() => {
            const selectionStr = window.getSelection().toString().trim();
            if (selectionStr.length === 0) {
                tweetBanner.classList.remove('show');
            }
        }, 100);
    });

    closeBannerBtn.addEventListener('click', () => {
        tweetBanner.classList.remove('show');
        window.getSelection().removeAllRanges();
    });

    // Refresh Button Click
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));

    // Search Input Event
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderReleaseNotes();
    });

    // Filter Tabs Events
    filterTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('.filter-tab');
        if (!tab) return;

        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentCategory = tab.dataset.category;
        renderReleaseNotes();
    });

    // Initial Load
    fetchReleaseNotes(true);
});
