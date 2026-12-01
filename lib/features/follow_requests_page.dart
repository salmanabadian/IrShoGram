import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:material_ui/material_ui.dart';

import '../repositories/firebase_social_repository.dart';

class FollowRequestsPage extends StatefulWidget {
  const FollowRequestsPage({super.key, required this.ownerUid});

  final String ownerUid;

  @override
  State<FollowRequestsPage> createState() => _FollowRequestsPageState();
}

class _FollowRequestsPageState extends State<FollowRequestsPage> {
  final _repository = FirebaseSocialRepository();
  final Set<String> _busyRequesters = {};

  Future<void> _respond(String requesterUid, {required bool approve}) async {
    if (!_busyRequesters.add(requesterUid)) return;
    setState(() {});
    try {
      if (approve) {
        await _repository.approveFollowRequest(widget.ownerUid, requesterUid);
      } else {
        await _repository.rejectFollowRequest(widget.ownerUid, requesterUid);
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('درخواست دنبال‌کردن پردازش نشد. دوباره تلاش کنید.')),
        );
      }
    } finally {
      _busyRequesters.remove(requesterUid);
      if (mounted) setState(() {});
    }
  }

  @override
  Widget build(BuildContext context) {
    final requests = FirebaseFirestore.instance
        .collection('users')
        .doc(widget.ownerUid)
        .collection('followRequests')
        .orderBy('createdAt', descending: true)
        .limit(50)
        .snapshots();

    return Scaffold(
      appBar: AppBar(title: const Text('درخواست‌های دنبال‌کردن')),
      body: StreamBuilder<QuerySnapshot<Map<String, dynamic>>>(
        stream: requests,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return const Center(
              child: Text('دریافت درخواست‌ها انجام نشد. اتصال اینترنت را بررسی کنید.'),
            );
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final docs = snapshot.data!.docs;
          if (docs.isEmpty) {
            return const Center(child: Text('درخواست دنبال‌کردن تازه‌ای ندارید.'));
          }
          return ListView.separated(
            itemCount: docs.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final request = docs[index];
              final requesterUid = request.id;
              final busy = _busyRequesters.contains(requesterUid);
              final profile = FirebaseFirestore.instance
                  .collection('users')
                  .doc(requesterUid)
                  .get();

              return FutureBuilder<DocumentSnapshot<Map<String, dynamic>>>(
                future: profile,
                builder: (context, userSnapshot) {
                  final data = userSnapshot.data?.data() ?? const <String, dynamic>{};
                  final username = data['username'] as String? ?? 'کاربر';
                  final displayName = data['displayName'] as String? ?? '';
                  final photoUrl = data['photoUrl'] as String?;
                  return ListTile(
                    leading: CircleAvatar(
                      backgroundImage: photoUrl != null && photoUrl.isNotEmpty
                          ? NetworkImage(photoUrl)
                          : null,
                      child: photoUrl == null || photoUrl.isEmpty
                          ? Text(username.isEmpty ? '?' : username[0].toUpperCase())
                          : null,
                    ),
                    title: Text(username),
                    subtitle: Text(displayName.isEmpty ? 'درخواست دنبال‌کردن' : displayName),
                    trailing: busy
                        ? const SizedBox(
                            width: 28,
                            height: 28,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : Wrap(
                            spacing: 4,
                            children: [
                              TextButton(
                                onPressed: () => _respond(requesterUid, approve: false),
                                child: const Text('رد'),
                              ),
                              FilledButton(
                                onPressed: () => _respond(requesterUid, approve: true),
                                child: const Text('تأیید'),
                              ),
                            ],
                          ),
                  );
                },
              );
            },
          );
        },
      ),
    );
  }
}
