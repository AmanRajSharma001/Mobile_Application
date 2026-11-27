import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  RefreshControl,
  Modal,
  Alert,
} from "react-native";
import { useTheme } from "../theme";
import { storageService } from "../services/storageService";
import {
  ScreenContainer,
  Avatar,
  SearchBar,
  Button,
  IconButton,
  Input,
  LoadingIndicator,
  EmptyState,
} from "../components/common";

export default function ContactsScreen({ navigation }) {
  const { colors, spacing, fontSize, fontWeight } = useTheme();

  const [contacts, setContacts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAbout, setNewAbout] = useState("");
  const [formErrors, setFormErrors] = useState({});

  const loadContacts = useCallback(async () => {
    try {
      const data = await storageService.getContacts();
      setContacts(data);
    } catch (e) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadContacts();
    const unsubscribe = navigation.addListener("focus", loadContacts);
    return unsubscribe;
  }, [navigation, loadContacts]);

  const onRefresh = () => {
    setRefreshing(true);
    loadContacts();
  };

  const handleStartChatWithContact = async (contact) => {
    const chat = await storageService.createChat({
      name: contact.name,
      avatar: contact.avatar,
    });
    if (chat) {
      navigation.navigate("IndividualChat", {
        chatId: chat.id,
        name: chat.name,
        avatar: chat.avatar,
      });
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!newName.trim()) {
      errors.name = "Contact name is required.";
    }
    if (!newPhone.trim()) {
      errors.phone = "Phone number is required.";
    } else if (newPhone.trim().length < 6) {
      errors.phone = "Please enter a valid phone number.";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveContact = async () => {
    if (!validateForm()) return;

    const newContact = {
      name: newName.trim(),
      phone: newPhone.trim(),
      about: newAbout.trim() || "Available",
      avatar: newName.trim().slice(0, 2).toUpperCase(),
      isOnline: false,
    };

    const updated = await storageService.addContact(newContact);
    if (updated) {
      setContacts(updated);
      setModalVisible(false);
      setNewName("");
      setNewPhone("");
      setNewAbout("");
      setFormErrors({});
      Alert.alert("Success", `${newContact.name} has been added to contacts.`);
    }
  };

  const filteredContacts = contacts.filter((contact) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    return (
      contact.name.toLowerCase().includes(query) ||
      contact.about.toLowerCase().includes(query) ||
      contact.phone.includes(query)
    );
  });

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingIndicator message="Loading contacts..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text
              style={[
                styles.headerTitle,
                { color: colors.text, fontSize: fontSize.display },
              ]}
            >
              Contacts
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {contacts.length} people in address book
            </Text>
          </View>
          <IconButton
            icon="➕"
            variant="primary"
            onPress={() => setModalVisible(true)}
            size={40}
          />
        </View>

        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by name, phone or status..."
        />
      </View>

      <FlatList
        data={filteredContacts}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.contactItem,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Avatar text={item.name} size={46} isOnline={item.isOnline} />

            <View style={styles.contactDetails}>
              <Text
                style={[
                  styles.contactName,
                  { color: colors.text, fontSize: fontSize.subhead },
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
              <Text
                style={[
                  styles.contactPhone,
                  { color: colors.textMuted, fontSize: fontSize.caption },
                ]}
              >
                {item.phone}
              </Text>
            </View>

            <View style={styles.contactActions}>
              <IconButton
                icon="💬"
                variant="filled"
                size={36}
                onPress={() => handleStartChatWithContact(item)}
                style={styles.actionBtn}
              />
              <IconButton
                icon="📞"
                variant="filled"
                size={36}
                onPress={() => Alert.alert("Calling", `Calling ${item.name} (${item.phone})...`)}
              />
            </View>
          </View>
        )}
        contentContainerStyle={
          filteredContacts.length === 0 ? styles.emptyContainer : styles.listContent
        }
        ListEmptyComponent={
          <EmptyState
            icon="👥"
            title={searchQuery ? "No contacts found" : "No contacts available"}
            description={
              searchQuery
                ? `No contacts match "${searchQuery}".`
                : "Add your friends and team members to start chatting."
            }
            actionLabel="Add New Contact"
            onAction={() => setModalVisible(true)}
          />
        }
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text
                style={[
                  styles.modalTitle,
                  { color: colors.text, fontSize: fontSize.title },
                ]}
              >
                Add New Contact
              </Text>
              <IconButton
                icon="✕"
                size={32}
                onPress={() => setModalVisible(false)}
              />
            </View>

            <Input
              label="Full Name"
              placeholder="e.g. Rahul Sharma"
              value={newName}
              onChangeText={setNewName}
              error={formErrors.name}
            />

            <Input
              label="Phone Number"
              placeholder="e.g. +91 98765 43210"
              value={newPhone}
              onChangeText={setNewPhone}
              keyboardType="phone-pad"
              error={formErrors.phone}
            />

            <Input
              label="About / Bio (Optional)"
              placeholder="e.g. Software Engineer"
              value={newAbout}
              onChangeText={setNewAbout}
            />

            <View style={styles.modalFooter}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setModalVisible(false)}
                style={styles.footerBtn}
              />
              <Button
                title="Save Contact"
                variant="primary"
                onPress={handleSaveContact}
                style={styles.footerBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 6,
  },
  headerTitle: {
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
    fontWeight: "500",
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  contactDetails: {
    flex: 1,
    marginLeft: 14,
  },
  contactName: {
    fontWeight: "700",
  },
  contactAbout: {
    marginTop: 2,
  },
  contactPhone: {
    marginTop: 2,
  },
  contactActions: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
  },
  actionBtn: {
    marginRight: 6,
  },
  listContent: {
    paddingBottom: 20,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: "center",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  modalTitle: {
    fontWeight: "700",
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 10,
  },
  footerBtn: {
    flex: 1,
    marginHorizontal: 6,
    alignSelf: "stretch",
  },
});
