# Ticket wallet, resale, and venue check-in

The guest site displays one admission credential per paid ticket under **My tickets**. Guests can list tickets in **Official resale**. Office prepares the admission roster before the event, and all gate devices use the venue coordinator over the local network.

## Set up the issuer

Run `npm run migration:run` and `node scripts/create-ticket-keys.mjs` using Node.js 24 or later. Put `TICKET_SIGNING_PRIVATE_KEY` and `TICKET_TOTP_SECRET` in the customer and Office APIs’ environment, then restart those APIs. Docker Compose passes both from the environment. Keep these values stable while issued tickets are valid. Provide `TICKET_SIGNING_PUBLIC_KEY` separately to the trusted venue coordinator. Store private keys and the TOTP secret outside source control.

## Buy, save, and resell

1. Sign in on the guest site, hold tickets on a paid event, and finish the mock payment. Open **My tickets** from the receipt or the account menu.
2. Select **Show QR code** to display the admission code. The wallet saves tickets automatically after payment and when you open **My tickets** online. On the device you will take to the venue, check that the wallet says **Available offline** before disconnecting. Use HTTPS or localhost, stay signed in on the device, and keep its clock synchronized.
3. To sell an eligible ticket, select **List for resale**. The highest buyer price is 110% of its original face value. The buyer pays the listed price. The platform deducts the seller fee shown in the form, rounded down to the nearest minor unit. The rate starts at 5% and can be edited in **Office → Resale fees** for future listings. The form shows what the buyer pays, the fee, and what you receive. In **Resale**, your own listings link back to **My tickets** for management.
4. A different signed-in guest completes payment in **Official resale**. One checkout can claim the listing at a time. A failed payment reopens the listing. A successful payment transfers the same admission, records the fee, and increments the credential version in the same transaction. The new owner sees a fresh QR in **My tickets**. The proof of concept records the fee and proceeds without moving real money. Resale does not create another admission or another primary sale.

The QR contains an Ed25519-signed ticket ID, event ID, credential version, and expiration, plus an eight-digit TOTP that rotates every 30 seconds. The scanner accepts the current or previous 30-second step to allow for scan timing. A screenshot can still work inside that tolerance if nobody has used it. The venue gives each admission one successful scan across all gates. A roster at the latest revision rejects credentials from before a resale.

## Prepare the venue

1. On the venue coordinator from the checkout directory, set `GATE_DATA_DIR` to a persistent local directory and run `node scripts/venue-gate.mjs init`. Copy the printed RSA public key. Keep the coordinator’s `keys.json` and SQLite files on the venue machine and restrict filesystem access to the operator.
2. Set `TICKET_SIGNING_PUBLIC_KEY` from the issuer setup on the coordinator. In Office, open the published paid event and select **Venue check-in**. Paste the coordinator public key, enter revision `0`, and select **Download roster**. The first download pairs the event with that coordinator. The downloaded roster is signed by the issuer and encrypted for the paired coordinator.
3. Run `node scripts/venue-gate.mjs import <roster-file>` on the coordinator. For later downloads, enter its last imported revision in Office to receive only changed credentials. Import a full roster if any intermediate revision is missing.
4. Once sales can end and all pending mock checkouts have finished, select **Finalize roster** in Office and import that download. This closes primary purchases and resale, cancels remaining listings, and freezes event changes for the venue. Scanning starts after the final roster is loaded.
5. Run `node scripts/venue-gate.mjs serve`. The scanner opens at `http://127.0.0.1:3400` for a test on the coordinator. For separate gate devices over the venue LAN, set `GATE_HOST` to the LAN address, set `GATE_TLS_CERT` and `GATE_TLS_KEY` to a certificate and key the devices trust, and open the scanner’s HTTPS URL. Use `GATE_PORT` to set the port if needed. Start each lane with the operator token from the local `keys.json`, select the event, and enter a distinct lane name. Use the camera or paste a current wallet code.

The coordinator validates the signed credentials and the current roster locally. Its SQLite database marks each ticket as used before reporting admission, and keeps the scan log through restarts. The cloud can be unreachable as long as gates can reach the same coordinator on the local network. If the LAN or coordinator fails, the scanner directs the guest to a staffed gate. Isolated lanes cannot safely deduplicate against each other.

## Sync after check-in

- With Office connectivity, set `OFFICE_API_URL` and a current `OFFICE_ACCESS_TOKEN` for an account with `gates.manage`. Run `node scripts/venue-gate.mjs sync <event-id>`. Each acknowledged batch advances the coordinator’s upload cursor.
- To carry scans to Office manually, run `node scripts/venue-gate.mjs export <event-id> [after]` and save its JSON output to a file. Upload it under **Venue check-in** for that event. If there are more than 250 scans, use the last acknowledged scan number as `after` for the next export. Identical uploads are safe to retry.

For a rehearsal, preload a roster, resell a ticket, and finalize with a delta. Disconnect the internet while keeping the venue LAN available. Scan the seller’s old code, scan the new owner’s code, and scan that admission again at another lane. The expected results are invalid, admitted, and already admitted. Reconnect and verify that importing the same scan batch twice records one admission.
