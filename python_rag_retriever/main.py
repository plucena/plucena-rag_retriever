from app import app
import logging

# Force reload to ensure all routes are loaded
logging.info("Starting main application with all routes loaded")

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
