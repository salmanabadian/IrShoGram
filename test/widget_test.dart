import 'package:flutter_test/flutter_test.dart';
import 'package:irshogram/main.dart';

void main() {
  testWidgets('IrShoGram shows the Firebase setup screen when initialization fails', (tester) async {
    await tester.pumpWidget(
      const IrShoGramApp(firebaseError: StateError('Firebase unavailable in test')),
    );

    expect(find.text('اتصال Firebase کامل نشده است'), findsOneWidget);
    expect(
      find.textContaining('com.irshogram.app'),
      findsOneWidget,
    );
  });
}
