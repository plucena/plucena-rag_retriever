import os
import logging
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.orm import DeclarativeBase
from werkzeug.middleware.proxy_fix import ProxyFix

# Configure logging
logging.basicConfig(level=logging.DEBUG)

class Base(DeclarativeBase):
    pass

db = SQLAlchemy(model_class=Base)

# create the app
app = Flask(__name__)
app.secret_key = os.environ.get("SESSION_SECRET", "dev-secret-key")
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)

# configure the database - EXCLUSIVELY use ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech
# NEVER use any other database endpoint
app.config["SQLALCHEMY_DATABASE_URI"] = "postgresql://neondb_owner:npg_adEVu6O3sIoG@ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require"
app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {
    "pool_recycle": 300,
    "pool_pre_ping": True,
}

# initialize the app with the extension
db.init_app(app)

with app.app_context():
    # Import models first
    import models
    
    # Create tables if they don't exist
    db.create_all()
    
    # Import routes after models and tables are created
    import routes
