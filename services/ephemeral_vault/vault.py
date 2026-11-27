import ctypes
import hashlib
import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List
from cryptography.fernet import Fernet


def _wipe_buffer(buffer: bytearray) -> None:
    """Overwrites a mutable bytearray in RAM with zeros before garbage collection."""
    if not isinstance(buffer, bytearray) or len(buffer) == 0:
        return
    address = ctypes.addressof(ctypes.c_char.from_buffer(buffer))
    ctypes.memset(address, 0, len(buffer))

class EphemeralPhiVault:
    """
    Zero-residue in-memory PHI processor with tamper-evident, zero-PHI HIPAA audit logs.
    Simulates AWS Nitro Enclaves (volatile RAM) + AWS KMS per-session crypto-shredding.
    """

    def __init__(self) -> None:
        self._active_sessions: Dict[str, Dict[str, bytearray]] = {}
        self.audit_log: List[Dict[str, str]] = []

    def _record_audit(self, pharmacist_id: str, order_id: str, action: str) -> None:
        """Logs Who, What, and When using one-way SHA-256 hashes (zero PHI persisted)."""
        order_fingerprint = hashlib.sha256(f"{order_id}:{pharmacist_id}".encode("utf-8")).hexdigest()
        previous_hash = self.audit_log[-1]["entry_hash"] if self.audit_log else "GENESIS"
        timestamp = datetime.now(timezone.utc).isoformat()

        raw_entry = f"{previous_hash}|{timestamp}|{pharmacist_id}|{action}|{order_fingerprint}"
        entry_hash = hashlib.sha256(raw_entry.encode("utf-8")).hexdigest()

        self.audit_log.append({
            "audit_id": str(uuid.uuid4()),
            "timestamp_utc": timestamp,
            "pharmacist_id": pharmacist_id,
            "action": action,
            "order_fingerprint": order_fingerprint,
            "previous_hash": previous_hash,
            "entry_hash": entry_hash,
        })

    def create_session(self, pharmacist_id: str, order_id: str, phi_payload: Dict[str, Any]) -> str:
        """Encrypts synthetic PHI in RAM using a per-session key and wipes the plaintext buffer."""
        session_id = str(uuid.uuid4())
        session_key = bytearray(Fernet.generate_key())
        cipher = Fernet(bytes(session_key))

        plaintext_buffer = bytearray(json.dumps(phi_payload).encode("utf-8"))
        try:
            encrypted_buffer = bytearray(cipher.encrypt(bytes(plaintext_buffer)))
        finally:
            _wipe_buffer(plaintext_buffer)

        self._active_sessions[session_id] = {
            "key": session_key,
            "ciphertext": encrypted_buffer,
        }
        self._record_audit(pharmacist_id, order_id, "SESSION_CREATED")
        return session_id

    def read_session(self, session_id: str, pharmacist_id: str, order_id: str) -> Dict[str, Any]:
        """Decrypts PHI on the fly for active clinical verification, then wipes decrypted RAM."""
        if session_id not in self._active_sessions:
            raise KeyError("Session not found or already crypto-shredded.")

        record = self._active_sessions[session_id]
        cipher = Fernet(bytes(record["key"]))
        decrypted_buffer = bytearray(cipher.decrypt(bytes(record["ciphertext"])))
        try:
            data = json.loads(decrypted_buffer.decode("utf-8"))
        finally:
            _wipe_buffer(decrypted_buffer)

        self._record_audit(pharmacist_id, order_id, "PHI_ACCESSED")
        return data

    def destroy_session(self, session_id: str, pharmacist_id: str, order_id: str) -> None:
        """Crypto-shreds the session key and wipes ciphertext from RAM immediately."""
        if session_id not in self._active_sessions:
            return

        record = self._active_sessions.pop(session_id)
        _wipe_buffer(record["key"])
        _wipe_buffer(record["ciphertext"])
        self._record_audit(pharmacist_id, order_id, "SESSION_SHREDDED")


if __name__ == "__main__":
    vault = EphemeralPhiVault()
    synthetic_phi = {
        "patient_token": "SYNTH-PT-8841",
        "drug": "Fosphenytoin 50 mg PE/mL",
        "order_dose_mg": 1150,
        "weight_kg": 76.5,
        "scr_mg_dl": 1.1,
    }

    sid = vault.create_session("PHARM-01", "ORD-9921", synthetic_phi)
    print("Decrypted in volatile RAM:", vault.read_session(sid, "PHARM-01", "ORD-9921"))

    vault.destroy_session(sid, "PHARM-01", "ORD-9921")
    print("\n--- Zero-PHI Tamper-Evident Audit Log ---")
    print(json.dumps(vault.audit_log, indent=2))

    try:
        vault.read_session(sid, "PHARM-01", "ORD-9921")
    except KeyError as exc:
        print("\nPost-shred access blocked:", exc)
