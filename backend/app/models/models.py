from enum import Enum

class NotificationType(str, Enum):
    # Posts
    LIKE        = "like"
    COMMENT     = "comment"
    REPLY       = "reply"
    MENTION     = "mention"
    # Social
    FOLLOW      = "follow"
    FOLLOW_ACCEPT = "follow_accept"
    # Messages
    MESSAGE     = "message"
    VOICE_MSG   = "voice_message"
    IMAGE_MSG   = "image_message"
    # Appels
    CALL_INCOMING = "call_incoming"
    CALL_MISSED   = "call_missed"
    CALL_DECLINED = "call_declined"
    CALL_ENDED    = "call_ended"