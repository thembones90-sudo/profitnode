# Daily pushup tracking

An existing daily quest titled `50 pushups` with five objectives containing `10 pushups` each gains a rep counter. Its checked sets become the starting count (three checked sets become 30/50); unchecked sets remain empty. The conversion touches only that quest and is saved once when QUESTS renders.

The quest detail accepts a partial amount. **Add pushups** fills the next unfinished set; **Correct total** subtracts from the last set. Counted sets and the daily total stay in sync. Reaching 50 does not complete the quest: the owner still uses **Complete quest**.

Each day's nonzero count is kept in `dailyCounts` inside the private quest record. Midnight clears today's sets and starts a new count, while the all-days total retains incomplete days. The tracker cannot create financial transactions or affect any other module. Full ledger backup and private cloud sync retain the history with the rest of QUESTS.
