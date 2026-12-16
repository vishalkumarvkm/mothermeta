# MotherMeta AI Voice Assistant (Ananya) — Website Integration Guide

Add the floating **Talk to Ananya • MotherMeta AI** voice assistant to `https://mothermeta.com/` by adding a single line of code to your website's footer.

---

## 1. Embed Snippet

Copy and paste this snippet into the **Footer** of your website (just before the closing `</body>` tag):

```html
<script src="https://tmltest.online/mothermeta/widget.js" defer></script>
```

---

## 2. How to Add It in WordPress

Choose whichever method your website uses:

### Option A: WPCode / Insert Headers and Footers Plugin (Recommended)
1. Log in to your **WordPress Admin Dashboard**.
2. Go to **Code Snippets → Header & Footer** (or **Settings → Insert Headers and Footers**).
3. Scroll to the **Footer** section and paste the `<script>` snippet above.
4. Click **Save Changes**.

### Option B: Elementor
1. Go to **Elementor → Custom Code → Add New**.
2. Give it a title (e.g., `MotherMeta AI Voice Widget`).
3. Set **Location** to **`</body> - End`**.
4. Paste the `<script>` snippet above.
5. Click **Publish** and set **Display Conditions** to **Entire Site**.

### Option C: Theme `footer.php`
1. Go to **Appearance → Theme File Editor**.
2. Open **`footer.php`** from the right-hand file list.
3. Paste the `<script>` snippet right before `</body>`.
4. Click **Update File**.

*(If you use a caching plugin such as WP Rocket, LiteSpeed Cache, or Cloudflare, clear the site cache after saving.)*

---

## 3. What Visitors Will See

- A floating **Talk to Ananya • MotherMeta AI** button appears in the bottom-right corner of every page (desktop and mobile).
- Clicking the button opens the **Welcome to MotherMeta AI** voice assistant directly on your website—no redirect required.
- Visitors can speak in **English** or **Hindi** after clicking **Start Voice Call** and allowing microphone access.
- Captured business leads are automatically emailed to:
  - `sam@thinkmindlabs.com`
  - `js@mothermeta.com`
  - `jk@mothermeta.com`

---

## 4. QR Code (Optional — Events, Brochures & Visiting Cards)

You can also view and download a scannable QR code that opens the voice assistant directly on mobile:

- **QR Code Page:** `https://tmltest.online/mothermeta/qr`
