import datetime
import logging
import feedparser
from flask import Flask, jsonify, render_template

app = Flask(__name__)
logging.basicConfig(level=logging.INFO)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_date(date_str):
    # Try parsing various feed date formats
    for fmt in ('%Y-%m-%dT%H:%M:%SZ', '%Y-%m-%dT%H:%M:%S%z', '%a, %d %b %Y %H:%M:%S %Z', '%Y-%m-%d'):
        try:
            dt = datetime.datetime.strptime(date_str, fmt)
            return dt.strftime('%B %d, %Y')
        except ValueError:
            pass
    return date_str

def extract_category(title):
    title_lower = title.lower()
    if 'feature' in title_lower:
        return 'Feature'
    elif 'change' in title_lower:
        return 'Change'
    elif 'deprecat' in title_lower:
        return 'Deprecation'
    elif 'fix' in title_lower or 'resolve' in title_lower:
        return 'Bug Fix'
    elif 'announc' in title_lower:
        return 'Announcement'
    return 'General'

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    try:
        logging.info("Fetching release notes from feed...")
        feed = feedparser.parse(FEED_URL)
        
        if feed.bozo:
            logging.warning(f"Feed parsing warning: {feed.bozo_exception}")
            
        entries = []
        for entry in feed.entries:
            # Extract content html
            content = ""
            if 'content' in entry:
                content = entry.content[0].value
            elif 'summary' in entry:
                content = entry.summary
            elif 'description' in entry:
                content = entry.description

            # Date formatting
            date_published = ""
            if 'updated' in entry:
                date_published = parse_date(entry.updated)
            elif 'published' in entry:
                date_published = parse_date(entry.published)
            
            title = entry.get('title', 'No Title')
            category = extract_category(title)
            
            entries.append({
                'id': entry.get('id', entry.get('link', '')),
                'title': title,
                'link': entry.get('link', ''),
                'date': date_published,
                'category': category,
                'content': content
            })
            
        return jsonify({
            'status': 'success',
            'count': len(entries),
            'data': entries
        })
    except Exception as e:
        logging.error(f"Error fetching/parsing feed: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
