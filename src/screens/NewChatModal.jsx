import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useTheme } from "../theme";
import { storageService } from "../services/storageService";
import {
  Avatar,
  Input,
  Button,
  IconButton,
  Divider,
  LoadingIndicator,
} from "../components/common";

export default function NewChatModal({ navigation }) {
  const { colors, spacing, fontSize, fontWeight } = useTheme();

  const [contacts, setContacts] = useState([]);
  const [recipientName, setRecipientName] = useState("");
  const [initialMessage, setInitialMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const data = await storageService.getContacts();
        setContacts(data);
      } catch (e) {
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleCreateChat = async (nameToUse, msgToUse) => {
    const targetName = (nameToUse || recipientName).trim();
    if (!targetName) {
      setError("Please enter or select a recipient name.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const chat = await storageService.createChat({
        name: targetName,
        initialMessage: (msgToUse || initialMessage).trim(),
      });

      if (chat) {
        navigation.goBack();
        navigation.navigate("IndividualChat", {
          chatId: chat.id,
          name: chat.name,
          avatar: chat.avatar,
        });
      } else {
        setError("Unable to initiate conversation. Please try again.");
      }
    } catch (err) {
      setError("An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectContact = (contact) => {
    handleCreateChat(contact.name, initialMessage);
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <LoadingIndicator message="Loading contacts..." />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={[styles.formCard, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Input
          label="Recipient Name"
          placeholder="Enter person's name or choose below"
          value={recipientName}
          onChangeText={(val) => {
            setRecipientName(val);
            setError("");
          }}
          error={error}
        />

        <Input
          label="First Message (Optional)"
          placeholder="Say hello, share an idea..."
          value={initialMessage}
          onChangeText={setInitialMessage}
          multiline
          numberOfLines={2}
        />

        <Button
          title="Start Conversation"
          variant="primary"
          onPress={() => handleCreateChat()}
          loading={submitting}
          fullWidth={true}
          style={styles.submitBtn}
        />
      </View>

      <View style={styles.contactsHeader}>
        <Text
          style={[
            styles.contactsTitle,
            { color: colors.textSecondary, fontSize: fontSize.small },
          ]}
        >
          OR SELECT FROM CONTACTS ({contacts.length})
        </Text>
      </View>

      <FlatList
        data={contacts}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => handleSelectContact(item)}
            style={({ pressed }) => [
              styles.contactRow,
              {
                backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Avatar text={item.name} size={42} isOnline={item.isOnline} />
            <View style={styles.contactInfo}>
              <Text
                style={[
                  styles.contactName,
                  { color: colors.text, fontSize: fontSize.body },
                ]}
              >
                {item.name}
              </Text>
              <Text
                style={[
                  styles.contactAbout,
                  { color: colors.textSecondary, fontSize: fontSize.small },
                ]}
                numberOfLines={1}
              >
                {item.about}
              </Text>
            </View>
            <Text style={[styles.arrow, { color: colors.primary }]}>➔</Text>
          </Pressable>
        )}
        contentContainerStyle={styles.listContent}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  formCard: {
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  submitBtn: {
    marginTop: 8,
  },
  contactsHeader: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  contactsTitle: {
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  contactInfo: {
    flex: 1,
    marginLeft: 12,
  },
  contactName: {
    fontWeight: "600",
  },
  contactAbout: {
    marginTop: 2,
  },
  arrow: {
    fontSize: 16,
    marginLeft: 8,
  },
  listContent: {
    paddingBottom: 24,
  },
});
