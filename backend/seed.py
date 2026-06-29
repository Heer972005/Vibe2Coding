import os
import sys
from datetime import datetime

# Load env file if available
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# Ensure the backend directory is in the path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.db import IS_MOCK_MODE, get_db

def seed_database():
    print("==================================================")
    print("COMMUNITY HERO AI - DATABASE SEEDING")
    print(f"Current Mode: {'MOCK MODE' if IS_MOCK_MODE else 'REAL FIREBASE MODE'}")
    print("==================================================")
    
    users_to_seed = [
        {
            "uid": "citizen-uid",
            "email": "citizen@test.com",
            "displayName": "Test Citizen",
            "role": "citizen",
            "password": "password123"
        },
        {
            "uid": "repair-uid",
            "email": "repair@test.com",
            "displayName": "Test Repair Team",
            "role": "repair_team",
            "password": "password123"
        },
        {
            "uid": "authority-uid",
            "email": "authority@test.com",
            "displayName": "Test Authority",
            "role": "authority",
            "password": "password123"
        }
    ]

    db = get_db()

    if IS_MOCK_MODE:
        # Seed Mock Database
        for u in users_to_seed:
            user_data = {
                "uid": u["uid"],
                "email": u["email"],
                "displayName": u["displayName"],
                "role": u["role"],
                "createdAt": datetime.utcnow().isoformat(),
                "reputationPoints": 0,
                "badges": []
            }
            db.save_user(u["uid"], user_data)
            print(f"Seeded mock user: {u['email']} (Role: {u['role']})")
        print("\nSeeding completed successfully in Mock Mode!")
        
    else:
        # Seed Real Firebase Authentication & Firestore
        try:
            import firebase_admin
            from firebase_admin import auth
            
            for u in users_to_seed:
                # 1. Firebase Authentication seeding
                # Delete user if they already exist to reset cleanly
                try:
                    existing_auth_user = auth.get_user_by_email(u["email"])
                    auth.delete_user(existing_auth_user.uid)
                    print(f"Deleted existing Firebase Auth user: {u['email']}")
                except Exception:
                    pass

                auth_user = auth.create_user(
                    uid=u["uid"],
                    email=u["email"],
                    password=u["password"],
                    display_name=u["displayName"]
                )
                print(f"Created Firebase Auth user: {auth_user.email} (UID: {auth_user.uid})")

                # 2. Firestore Document seeding
                from google.cloud import firestore
                user_doc_ref = db.collection("users").document(auth_user.uid)
                
                # Delete document if it already exists to reset cleanly
                user_doc_ref.delete()
                
                user_data = {
                    "uid": auth_user.uid,
                    "email": auth_user.email,
                    "displayName": auth_user.display_name,
                    "role": u["role"],
                    "createdAt": firestore.SERVER_TIMESTAMP,
                    "reputationPoints": 0,
                    "badges": []
                }
                user_doc_ref.set(user_data)
                print(f"Seeded Firestore profile for: {auth_user.email}")
                
            print("\nSeeding completed successfully in Real Firebase Mode!")
        except Exception as e:
            print(f"\nError seeding Real Firebase: {e}", file=sys.stderr)
            print("Please make sure your Firebase environment is correctly configured or credentials are valid.", file=sys.stderr)
            sys.exit(1)

if __name__ == "__main__":
    seed_database()
