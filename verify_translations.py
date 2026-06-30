import json
import os

def check_keys(dict1, dict2, prefix=""):
    missing = []
    for k, v in dict1.items():
        full_key = f"{prefix}.{k}" if prefix else k
        if k not in dict2:
            missing.append(full_key)
        elif isinstance(v, dict):
            if not isinstance(dict2[k], dict):
                missing.append(f"{full_key} (type mismatch)")
            else:
                missing.extend(check_keys(v, dict2[k], full_key))
    return missing

def main():
    # Detect run path to find locales directory
    root_dir = os.path.dirname(os.path.abspath(__file__))
    base_dir = os.path.join(root_dir, "frontend", "src", "locales")
    if not os.path.exists(base_dir):
        # Fallback if run from frontend or backend folder
        base_dir = os.path.join(root_dir, "..", "frontend", "src", "locales")
        
    en_path = os.path.join(base_dir, "en.json")
    hi_path = os.path.join(base_dir, "hi.json")
    gu_path = os.path.join(base_dir, "gu.json")

    with open(en_path, "r", encoding="utf-8") as f:
        en = json.load(f)
    with open(hi_path, "r", encoding="utf-8") as f:
        hi = json.load(f)
    with open(gu_path, "r", encoding="utf-8") as f:
        gu = json.load(f)

    print("Checking Hindi translations against English...")
    missing_hi = check_keys(en, hi)
    if missing_hi:
        print(f"Missing keys in Hindi ({len(missing_hi)}):")
        for k in missing_hi:
            print(f"  - {k}")
    else:
        print("Hindi translation is complete!")

    print("\nChecking Gujarati translations against English...")
    missing_gu = check_keys(en, gu)
    if missing_gu:
        print(f"Missing keys in Gujarati ({len(missing_gu)}):")
        for k in missing_gu:
            print(f"  - {k}")
    else:
        print("Gujarati translation is complete!")

if __name__ == "__main__":
    main()
