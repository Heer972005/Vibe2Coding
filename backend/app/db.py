import os
import json
import logging
from typing import Dict, Any, Optional
from datetime import datetime

logger = logging.getLogger("uvicorn")

# Resolve paths relative to the backend/ directory (parent of app/),
# so JSON persistence files are always in the same location regardless
# of the working directory from which uvicorn is started.
_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Determine if we should run in mock mode
FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID")
MOCK_AUTH = os.getenv("MOCK_AUTH", "false").lower() == "true"

IS_MOCK_MODE = (
    MOCK_AUTH 
    or not FIREBASE_PROJECT_ID 
    or FIREBASE_PROJECT_ID.startswith("mock_") 
    or FIREBASE_PROJECT_ID.startswith("your_")
)

# Initialize Real Firebase Admin SDK if not in mock mode
db_client = None
if not IS_MOCK_MODE:
    try:
        import firebase_admin
        from firebase_admin import credentials, firestore
        
        # Check if already initialized to avoid duplicate initialization error
        if not firebase_admin._apps:
            # If a service account file is specified, use it. Otherwise, use application default credentials.
            cred_path = os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH")
            if cred_path and os.path.exists(cred_path):
                cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred)
            else:
                firebase_admin.initialize_app()
        db_client = firestore.client()
        logger.info("Successfully initialized Firebase Admin SDK and Firestore connection.")
    except Exception as e:
        logger.error(f"Failed to initialize Firebase Admin SDK: {e}. Falling back to MOCK mode.")
        IS_MOCK_MODE = True
else:
    logger.info("Firebase is not configured or MOCK_AUTH is set to True. Running database in MOCK mode.")

class MockFirestore:
    """
    A simple file-persisted mock Firestore to support development 
    without requiring active Firebase credentials.
    """
    def __init__(self, filepath: str = "mock_db.json"):
        self.filepath = filepath
        self._init_db()

    def _init_db(self):
        db = {}
        if os.path.exists(self.filepath):
            try:
                with open(self.filepath, "r") as f:
                    db = json.load(f)
            except Exception:
                db = {}
        
        if "users" not in db:
            db["users"] = {}
            
        users_to_seed = {
            "citizen-uid": {
                "uid": "citizen-uid",
                "email": "citizen@test.com",
                "displayName": "Test Citizen",
                "role": "citizen",
                "createdAt": datetime.utcnow().isoformat(),
                "reputationPoints": 0,
                "badges": []
            },
            "authority-uid": {
                "uid": "authority-uid",
                "email": "authority@test.com",
                "displayName": "Test Authority",
                "role": "authority",
                "createdAt": datetime.utcnow().isoformat(),
                "reputationPoints": 0,
                "badges": []
            },
            "repair-uid": {
                "uid": "repair-uid",
                "email": "repair@test.com",
                "displayName": "Test Repair Team",
                "role": "repair_team",
                "skills": ["pothole", "streetlight_failure", "garbage"],
                "currentWorkload": 0,
                "location": {"lat": 12.9716, "lng": 77.5946},
                "createdAt": datetime.utcnow().isoformat(),
                "reputationPoints": 0,
                "badges": []
            },
            "repair-team-1": {
                "uid": "repair-team-1",
                "email": "repair1@test.com",
                "displayName": "Alpha Repair Crew",
                "role": "repair_team",
                "skills": ["pothole", "damaged_road"],
                "currentWorkload": 0,
                "location": {"lat": 12.9716, "lng": 77.5946},
                "createdAt": datetime.utcnow().isoformat(),
                "reputationPoints": 0,
                "badges": []
            },
            "repair-team-2": {
                "uid": "repair-team-2",
                "email": "repair2@test.com",
                "displayName": "Beta Repair Crew",
                "role": "repair_team",
                "skills": ["streetlight_failure", "public_hazard"],
                "currentWorkload": 0,
                "location": {"lat": 12.9616, "lng": 77.5846},
                "createdAt": datetime.utcnow().isoformat(),
                "reputationPoints": 0,
                "badges": []
            },
            "repair-team-3": {
                "uid": "repair-team-3",
                "email": "repair3@test.com",
                "displayName": "Gamma Repair Crew",
                "role": "repair_team",
                "skills": ["garbage", "water_leakage", "fallen_tree"],
                "currentWorkload": 0,
                "location": {"lat": 12.9816, "lng": 77.6046},
                "createdAt": datetime.utcnow().isoformat(),
                "reputationPoints": 0,
                "badges": []
            }
        }
        
        for uid, user_data in users_to_seed.items():
            db["users"][uid] = user_data
            
        self._save(db)
        logger.info(f"Initialized mock database at {self.filepath} with extended profiles.")

    def _load(self) -> Dict[str, Any]:
        try:
            with open(self.filepath, "r") as f:
                return json.load(f)
        except Exception:
            return {"users": {}}

    def _save(self, data: Dict[str, Any]):
        try:
            with open(self.filepath, "w") as f:
                json.dump(data, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to write mock db to disk: {e}")

    def get_user(self, uid: str) -> Optional[Dict[str, Any]]:
        db = self._load()
        return db.get("users", {}).get(uid)

    def get_user_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        db = self._load()
        for user in db.get("users", {}).values():
            if user.get("email") == email:
                return user
        return None

    def save_user(self, uid: str, user_data: Dict[str, Any]) -> Dict[str, Any]:
        db = self._load()
        if "users" not in db:
            db["users"] = {}
        # Keep createdAt serialized or format datetime
        if isinstance(user_data.get("createdAt"), datetime):
            user_data["createdAt"] = user_data["createdAt"].isoformat()
        db["users"][uid] = user_data
        self._save(db)
        return user_data

# Instantiate Mock DB (path anchored to backend/)
mock_db = MockFirestore(os.path.join(_BACKEND_DIR, "mock_db.json"))

class MockIssuesStore:
    """
    A simple file-persisted mock store specifically for Issues
    to comply with offline mock_issues.json persistence.
    """
    def __init__(self, filepath: str = "mock_issues.json"):
        self.filepath = filepath
        self._init_db()

    def _init_db(self):
        if not os.path.exists(self.filepath):
            self._save({})
            logger.info(f"Initialized mock issues database at {self.filepath}.")

    def _load(self) -> Dict[str, Any]:
        try:
            with open(self.filepath, "r") as f:
                return json.load(f)
        except Exception:
            return {}

    def _save(self, data: Dict[str, Any]):
        try:
            with open(self.filepath, "w") as f:
                json.dump(data, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to write mock issues to disk: {e}")

    def get_issue(self, issue_id: str) -> Optional[Dict[str, Any]]:
        db = self._load()
        return db.get(issue_id)

    def get_all_issues(self) -> list[Dict[str, Any]]:
        db = self._load()
        return list(db.values())

    def save_issue(self, issue_id: str, issue_data: Dict[str, Any]) -> Dict[str, Any]:
        db = self._load()
        db[issue_id] = issue_data
        self._save(db)
        return issue_data

    def delete_issue(self, issue_id: str) -> bool:
        db = self._load()
        if issue_id in db:
            del db[issue_id]
            self._save(db)
            return True
        return False

# Instantiate Mock Issues DB (path anchored to backend/)
mock_issues_db = MockIssuesStore(os.path.join(_BACKEND_DIR, "mock_issues.json"))

class MockCommentsStore:
    """
    A simple file-persisted mock store specifically for Comments
    to comply with offline mock_comments.json persistence.
    """
    def __init__(self, filepath: str = "mock_comments.json"):
        self.filepath = filepath
        self._init_db()

    def _init_db(self):
        if not os.path.exists(self.filepath):
            self._save([])
            logger.info(f"Initialized mock comments database at {self.filepath}.")

    def _load(self) -> list[Dict[str, Any]]:
        try:
            with open(self.filepath, "r") as f:
                return json.load(f)
        except Exception:
            return []

    def _save(self, data: list[Dict[str, Any]]):
        try:
            with open(self.filepath, "w") as f:
                json.dump(data, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to write mock comments to disk: {e}")

    def add_comment(self, comment_data: Dict[str, Any]) -> Dict[str, Any]:
        db = self._load()
        db.append(comment_data)
        self._save(db)
        return comment_data

    def get_comments_for_issue(self, issue_id: str) -> list[Dict[str, Any]]:
        db = self._load()
        return [c for c in db if c.get("issueId") == issue_id]

# Instantiate Mock Comments DB (path anchored to backend/)
mock_comments_db = MockCommentsStore(os.path.join(_BACKEND_DIR, "mock_comments.json"))

def get_db():
    """
    Returns the appropriate database representation (Real or Mock).
    """
    if IS_MOCK_MODE:
        return mock_db
    return db_client

def get_issues_db():
    """
    Returns the appropriate issues database helper or client.
    """
    if IS_MOCK_MODE:
        return mock_issues_db
    return db_client

def get_comments_db():
    """
    Returns the appropriate comments database helper or client.
    """
    if IS_MOCK_MODE:
        return mock_comments_db
    return db_client

class MockRepairsStore:
    """
    A simple file-persisted mock store specifically for Repairs
    to comply with offline mock_repairs.json persistence.
    """
    def __init__(self, filepath: str = "mock_repairs.json"):
        self.filepath = filepath
        self._init_db()

    def _init_db(self):
        if not os.path.exists(self.filepath):
            self._save({})
            logger.info(f"Initialized mock repairs database at {self.filepath}.")

    def _load(self) -> Dict[str, Any]:
        try:
            with open(self.filepath, "r") as f:
                return json.load(f)
        except Exception:
            return {}

    def _save(self, data: Dict[str, Any]):
        try:
            with open(self.filepath, "w") as f:
                json.dump(data, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to write mock repairs to disk: {e}")

    def get_repair(self, repair_id: str) -> Optional[Dict[str, Any]]:
        db = self._load()
        return db.get(repair_id)

    def get_all_repairs(self) -> list[Dict[str, Any]]:
        db = self._load()
        return list(db.values())

    def save_repair(self, repair_id: str, repair_data: Dict[str, Any]) -> Dict[str, Any]:
        db = self._load()
        db[repair_id] = repair_data
        self._save(db)
        return repair_data

    def delete_repair(self, repair_id: str) -> bool:
        db = self._load()
        if repair_id in db:
            del db[repair_id]
            self._save(db)
            return True
        return False

# Instantiate Mock Repairs DB (path anchored to backend/)
mock_repairs_db = MockRepairsStore(os.path.join(_BACKEND_DIR, "mock_repairs.json"))

def get_repairs_db():
    """
    Returns the appropriate repairs database helper or client.
    """
    if IS_MOCK_MODE:
        return mock_repairs_db
    return db_client


