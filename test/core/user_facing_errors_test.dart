import 'package:flutter_test/flutter_test.dart';
import 'package:irshogram/core/user_facing_errors.dart';

void main() {
  test('safe operation failures contain only the user-facing action', () {
    expect(
      safeOperationFailure('ارسال پیام'),
      'ارسال پیام انجام نشد. دوباره تلاش کنید.',
    );
  });

  test('safe operation failure does not require or expose backend exceptions', () {
    final message = safeOperationFailure('انتشار پست');

    expect(message, isNot(contains('Firebase')));
    expect(message, isNot(contains('Exception')));
    expect(message, isNot(contains('permission-denied')));
  });
}
