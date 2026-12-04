-- Keep existing installations consistent with the supported in-app notification channel.
-- Email delivery is not implemented; its reserved API flag must not promise a successful delivery.
UPDATE system_settings SET email_notifications = FALSE WHERE email_notifications = TRUE;
