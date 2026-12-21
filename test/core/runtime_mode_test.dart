import 'package:flutter_test/flutter_test.dart';
import 'package:irshogram/core/runtime_mode.dart';

void main() {
  group('shouldUseFirebaseBackend', () {
    test('keeps production on Firebase even if local mode is requested', () {
      expect(shouldUseFirebaseBackend(previewMode: false, requested: false), isTrue);
    });

    test('allows the explicit preview build to use local persistence', () {
      expect(shouldUseFirebaseBackend(previewMode: true, requested: false), isFalse);
    });

    test('keeps Firebase enabled when requested in preview mode', () {
      expect(shouldUseFirebaseBackend(previewMode: true, requested: true), isTrue);
    });

    test('keeps Firebase enabled for the normal production configuration', () {
      expect(shouldUseFirebaseBackend(previewMode: false, requested: true), isTrue);
    });
  });
}
