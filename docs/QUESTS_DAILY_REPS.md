# Daily pushup tracking

An existing daily quest titled `50 pushups` with five objectives containing `10 pushups` each gains a rep counter. Its checked sets become the starting count (three checked sets become 30/50); unchecked sets remain empty. The conversion touches only that quest and is saved once when QUESTS renders.

The quest detail accepts a partial amount. **Add pushups** fills the next unfinished set; **Correct total** subtracts from the last set. Counted sets and the daily total stay in sync. Reaching 50 does not complete the quest: the owner still uses **Complete quest**.

Each day's nonzero count is kept in `dailyCounts` inside the private quest record. Midnight clears today's sets and starts a new count, while the all-days total retains incomplete days. The tracker cannot create financial transactions or affect any other module. Full ledger backup and private cloud sync retain the history with the rest of QUESTS.

**Earlier days** in the tracker accepts a past date and the actual number of pushups done. Saving a date replaces its previous count; saving 0 clears it. Older dates in `dailyHistory` are shown as completed with “Count not logged” until the owner supplies a number. Completion alone never implies 50 reps. Backfilling leaves today's sets, quest completion and streak unchanged.

**Total pushups ever** is the primary figure in the tracker. It sums the actual recorded reps across all dated entries, including today's partial or complete count. It never substitutes the 50-rep target for a date without a saved count.
