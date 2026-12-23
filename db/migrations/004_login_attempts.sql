-- Wrong passwords in a row, per email (AUTH-2). Keyed by email and not by user, so an email
-- without an account is locked in the same way and the lock does not reveal who is registered.
CREATE TABLE login_attempts (
  email          text        PRIMARY KEY,
  failed_count   integer     NOT NULL CHECK (failed_count > 0),
  last_failed_at timestamptz NOT NULL DEFAULT now()
);
