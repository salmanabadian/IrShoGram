/// Prevents device-local preview persistence from being selected in production.
/// The local store is available only in an explicitly built preview APK.
bool shouldUseFirebaseBackend({
  required bool previewMode,
  required bool requested,
}) => !previewMode || requested;
