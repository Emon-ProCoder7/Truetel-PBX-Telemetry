-- Caller's name, picked up from the call content itself (the AI only fills
-- this in when the caller actually states their name or is addressed by
-- it during the call; never guessed).
alter table calls add column if not exists ai_caller_name text;
