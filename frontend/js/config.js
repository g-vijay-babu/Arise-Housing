// Configure your deployed backend API URL when hosting the frontend on GitHub Pages.
// Leave empty ("") on localhost when served by the backend, or set e.g. "https://your-api.onrender.com".
window.ARISE_CONFIG = {
  API_BASE_URL:
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
      ? window.location.port === "4000"
        ? ""
        : "http://localhost:4000"
      : "",
};
