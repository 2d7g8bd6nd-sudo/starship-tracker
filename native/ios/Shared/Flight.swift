import Foundation
import ActivityKit
import SwiftUI

let site = URL(string: "https://2d7g8bd6nd-sudo.github.io/starship-tracker/")!

struct Flight: Decodable {
    let flight: Int?
    let phase: String
    let target: Double?
    let checked_at: String

    var expiry: Date? {
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime,.withFractionalSeconds]
        return (iso.date(from: checked_at) ?? ISO8601DateFormatter().date(from: checked_at))?.addingTimeInterval(360)
    }
    var launch: Date? {
        guard phase == "scheduled", (flight ?? 0) > 0, let target, let expiry,
              expiry > Date(), expiry.timeIntervalSinceNow <= 365 else { return nil }
        let date = Date(timeIntervalSince1970: target/1000)
        return date > Date() ? date : nil
    }
    static func fetch() async -> Flight? {
        let request = URLRequest(url: site.appendingPathComponent("data/countdown.json"),
                                 cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
        guard let (data,response) = try? await URLSession.shared.data(for:request),
              (response as? HTTPURLResponse)?.statusCode == 200 else { return nil }
        return try? JSONDecoder().decode(Flight.self,from:data)
    }
}

struct Launch: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        let target: Date
    }
    let flight: Int
}

struct Counter: View {
    let target: Date
    var body: some View {
        Text(timerInterval: min(Date.now,target)...target, countsDown: true)
            .monospacedDigit().foregroundStyle(.mint)
    }
}
