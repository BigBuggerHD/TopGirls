-- Das interne Nachrichtensystem wurde entfernt: Benachrichtigungen, die dorthin verlinken, sind gegenstandslos.
-- (Die Tabellen Conversation/Message bleiben für Datenexport und Kontolöschung bestehen.)
DELETE FROM "Notification" WHERE "link" LIKE '/dashboard/nachrichten%';
