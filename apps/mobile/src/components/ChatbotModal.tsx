import React, { useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { SERVICE_TIMING } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS } from "../theme/kwalityTheme";
import type { MainTabParamList } from "../types/navigation";

interface ChatAction {
  label: string;
  href: string;
}

interface ChatMessage {
  id: string;
  role: "bot" | "user";
  text: string;
  actions?: ChatAction[];
}

const QUICK_PROMPTS = [
  "Where are you located?",
  "Best dishes & ice cream?",
  "Pickup & delivery times?",
  "Allergens & Veg options?",
  "Catering enquiry",
];

function localBotFallback(text: string): {
  reply: string;
  actions: ChatAction[];
} {
  const lower = text.toLowerCase();
  if (lower.includes("location") || lower.includes("address") || lower.includes("hour")) {
    return {
      reply:
        "We have two Bakersfield locations:\n• California Ave: 5625 California Ave Ste. 200 (+1 661-447-4088)\n• Panama Ln: 3541 Panama Ln #100 (+1 661-501-1317)",
      actions: [{ label: "View Locations", href: "/locations" }],
    };
  }
  if (lower.includes("time") || lower.includes("pickup") || lower.includes("deliver") || lower.includes("long")) {
    return {
      reply: `Estimated times: ASAP Pickup is ready in ${SERVICE_TIMING.PICKUP.rangeLabel}, and ASAP Delivery arrives in ${SERVICE_TIMING.DELIVERY.rangeLabel} ($3.99 fee within 8 mi of either branch).`,
      actions: [{ label: "Order Online", href: "/order" }],
    };
  }
  if (lower.includes("allergen") || lower.includes("nut") || lower.includes("dairy") || lower.includes("gluten") || lower.includes("veg")) {
    return {
      reply:
        "We offer many Vegetarian dishes, though our kitchen handles dairy, tree nuts, wheat/gluten, soy, and spices. Please confirm severe allergies directly with our staff before ordering.",
      actions: [{ label: "Browse Menu", href: "/menu" }],
    };
  }
  if (lower.includes("track") || lower.includes("order") || lower.includes("kw")) {
    return {
      reply:
        "For your privacy, please check live order progress inside the Track Order tab using both your order number and checkout phone number (or your confirmation link).",
      actions: [{ label: "Track Order", href: "/order#track" }],
    };
  }
  if (lower.includes("cater")) {
    return {
      reply:
        "We cater weddings, birthdays, and corporate events for 25–500+ guests with custom North Indian menus & Kwality Kulfi bars!",
      actions: [{ label: "Request Catering", href: "/catering" }],
    };
  }
  return {
    reply:
      "Namaste! Try our Butter Chicken, Paneer Butter Masala, Choley Bhature, Masala Dosa, or Royal Rose & Pistachio Ice Cream!",
    actions: [{ label: "Browse Full Menu", href: "/menu" }],
  };
}

export function ChatbotModal({ hideFab = false }: { hideFab?: boolean }) {
  const { apiBaseUrl, menuItems, isChatOpen, setChatOpen } = useMobileApp();
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const [fabDismissed, setFabDismissed] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "bot",
      text: `Namaste! I'm your automated Kwality Assistant. Ask me about our ${menuItems.length} dishes, Bakersfield locations, timings, allergens, catering, or how to track an order!`,
      actions: [
        { label: "Explore Menu", href: "/menu" },
        { label: "Track Order", href: "/order#track" },
      ],
    },
  ]);

  const handleActionHref = (href: string) => {
    setChatOpen(false);
    if (href.startsWith("/locations")) {
      navigation.navigate("Locations");
    } else if (href.startsWith("/order")) {
      navigation.navigate("Order", {
        initialMode: href.includes("track") ? "TRACK" : "CART",
      });
    } else if (href.startsWith("/catering")) {
      navigation.navigate("Explore", { initialSection: "CATERING" });
    } else {
      navigation.navigate("Menu");
    }
  };

  const sendMessage = async (raw?: string) => {
    const trimmed = (raw ?? input).trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!raw) setInput("");
    setSending(true);

    try {
      const res = await fetch(`${apiBaseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      if (!res.ok) throw new Error("offline");
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: "bot",
          text: String(data.reply || "").replace(/\*\*/g, ""),
          actions: Array.isArray(data.actions) ? data.actions : undefined,
        },
      ]);
    } catch {
      const fallback = localBotFallback(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: "bot",
          text: fallback.reply,
          actions: fallback.actions,
        },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    }
  };

  return (
    <>
      {/* Floating Ask Kwality Assistant Pill (hidden on Order tab so checkout controls are never covered) */}
      {!hideFab && !fabDismissed ? (
        <View style={styles.fabWrap}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setChatOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open Kwality automated assistant chat"
            style={styles.fab}
          >
            <Image
              source={resolveMedia("/images/kwality-assistant.jpg")}
              style={styles.fabAvatar}
            />
            <View>
              <Text style={styles.fabTitle}>Ask Kwality</Text>
              <Text style={styles.fabSub}>● Assistant</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setFabDismissed(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Hide assistant button"
            style={styles.fabDismissBtn}
          >
            <Ionicons name="close" size={12} color={KWALITY_COLORS.white} />
          </TouchableOpacity>
        </View>
      ) : null}

      <Modal
        visible={isChatOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setChatOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalBackdrop}
        >
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleRow}>
                <Image
                  source={resolveMedia("/images/kwality-assistant.jpg")}
                  style={styles.headerAvatar}
                />
                <View>
                  <Text style={styles.headerTitle}>Kwality Assistant</Text>
                  <Text style={styles.headerSub}>
                    Menu · Orders · Bakersfield Branches
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setChatOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close assistant chat"
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={KWALITY_COLORS.white} />
              </TouchableOpacity>
            </View>

            <View style={styles.disclosureBar}>
              <Text style={styles.disclosureText}>
                Automated assistant — please confirm severe allergies, live pricing, and active order changes with restaurant staff.
              </Text>
            </View>

            <ScrollView
              ref={scrollRef}
              style={styles.messagesScroll}
              contentContainerStyle={styles.messagesContainer}
            >
              {messages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.bubbleWrap,
                    msg.role === "user"
                      ? styles.bubbleWrapUser
                      : styles.bubbleWrapBot,
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      msg.role === "user" ? styles.bubbleUser : styles.bubbleBot,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleText,
                        msg.role === "user"
                          ? styles.bubbleTextUser
                          : styles.bubbleTextBot,
                      ]}
                    >
                      {msg.text}
                    </Text>
                  </View>

                  {msg.actions && msg.actions.length > 0 ? (
                    <View style={styles.actionRow}>
                      {msg.actions.map((act) => (
                        <TouchableOpacity
                          key={act.label}
                          onPress={() => handleActionHref(act.href)}
                          style={styles.actionChip}
                        >
                          <Text style={styles.actionChipText}>{act.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.quickBar}
              contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}
            >
              {QUICK_PROMPTS.map((q) => (
                <TouchableOpacity
                  key={q}
                  onPress={() => sendMessage(q)}
                  style={styles.quickChip}
                >
                  <Text style={styles.quickChipText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.inputRow}>
              <TextInput
                value={input}
                onChangeText={setInput}
                accessibilityLabel="Type a message for Kwality Assistant"
                placeholder="Ask about menu, timings, allergens..."
                placeholderTextColor={KWALITY_COLORS.muted}
                style={styles.input}
                onSubmitEditing={() => sendMessage()}
                returnKeyType="send"
              />
              <TouchableOpacity
                onPress={() => sendMessage()}
                disabled={sending}
                accessibilityRole="button"
                accessibilityLabel="Send message"
                style={styles.sendBtn}
              >
                <Ionicons name="send" size={16} color={KWALITY_COLORS.white} />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fabWrap: {
    position: "absolute",
    right: 14,
    bottom: 78,
    flexDirection: "row",
    alignItems: "center",
  },
  fab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: KWALITY_COLORS.burgundy,
    borderWidth: 1.5,
    borderColor: KWALITY_COLORS.gold,
    borderRadius: 999,
    paddingLeft: 6,
    paddingRight: 13,
    paddingVertical: 6,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabDismissBtn: {
    position: "absolute",
    top: -6,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: KWALITY_COLORS.ink,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.champagne,
    alignItems: "center",
    justifyContent: "center",
    elevation: 7,
  },
  disclosureBar: {
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  disclosureText: {
    fontSize: 10,
    lineHeight: 14,
    color: "#9A3412",
    fontWeight: "600",
  },
  fabAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.champagne,
  },
  fabTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.white,
  },
  fabSub: {
    fontSize: 10,
    fontWeight: "600",
    color: "#6EE7B7",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    height: "82%",
    backgroundColor: KWALITY_COLORS.ivory,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  sheetHeader: {
    backgroundColor: KWALITY_COLORS.burgundyDark,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: KWALITY_COLORS.gold,
  },
  headerTitle: {
    color: KWALITY_COLORS.white,
    fontSize: 16,
    fontWeight: "800",
  },
  headerSub: {
    color: KWALITY_COLORS.champagne,
    fontSize: 11,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  messagesScroll: {
    flex: 1,
  },
  messagesContainer: {
    padding: 14,
    gap: 12,
  },
  bubbleWrap: {
    maxWidth: "85%",
  },
  bubbleWrapBot: {
    alignSelf: "flex-start",
  },
  bubbleWrapUser: {
    alignSelf: "flex-end",
  },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleBot: {
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
  },
  bubbleUser: {
    backgroundColor: KWALITY_COLORS.red,
  },
  bubbleText: {
    fontSize: 13,
    lineHeight: 19,
  },
  bubbleTextBot: {
    color: KWALITY_COLORS.ink,
  },
  bubbleTextUser: {
    color: KWALITY_COLORS.white,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  actionChip: {
    backgroundColor: KWALITY_COLORS.cream,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.gold,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  actionChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.redDark,
  },
  quickBar: {
    maxHeight: 42,
    borderTopWidth: 1,
    borderTopColor: KWALITY_COLORS.border,
    paddingVertical: 6,
    backgroundColor: KWALITY_COLORS.white,
  },
  quickChip: {
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: KWALITY_COLORS.ink,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    backgroundColor: KWALITY_COLORS.white,
    borderTopWidth: 1,
    borderTopColor: KWALITY_COLORS.border,
  },
  input: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13,
    color: KWALITY_COLORS.ink,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: KWALITY_COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
});
