import Foundation

let now = ISO8601DateFormatter().date(from: "2026-12-24T08:00:00Z")!
let target = now.addingTimeInterval(3600)

func read(_ phase: String = "scheduled", flight: Int? = 17, date: Date? = target,
          checked: String = "2026-12-24T08:00:00.000000+00:00") throws -> Flight {
    var payload: [String: Any] = ["phase":phase, "checked_at":checked]
    payload["flight"] = flight
    payload["target"] = date.map { $0.timeIntervalSince1970 * 1000 }
    let raw = try JSONSerialization.data(withJSONObject:payload)
    return try JSONDecoder().decode(Flight.self, from:raw)
}

let flight = try read()
precondition(flight.launch(at:now) == target)
precondition(flight.launch(at:now.addingTimeInterval(359)) == target)
precondition(flight.launch(at:now.addingTimeInterval(360)) == nil)
let delayed = try read(date:target.addingTimeInterval(600), checked:"2026-12-24T08:00:00Z")
precondition(delayed.launch(at:now) == target.addingTimeInterval(600))
for phase in ["hold","postponed","waiting","cancelled","elapsed","launched","completed","unverified"] {
    let paused = try read(phase)
    precondition(paused.launch(at:now) == nil)
}
for invalid in try [read(flight:nil),read(flight:0),read(date:nil),read(date:now),
                    read(checked:"2026-12-24T08:00:06Z"),read(checked:"invalid")] {
    precondition(invalid.launch(at:now) == nil)
}
print("Clock OK: launch, delay, expiry, holds, cancellation, missing or invalid values")
