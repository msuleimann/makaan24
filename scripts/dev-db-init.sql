-- Runs only when the dev volume is created for the first time:
-- a separate database for automated tests, so tests never touch development data.
CREATE DATABASE makaan24_test OWNER makaan;
