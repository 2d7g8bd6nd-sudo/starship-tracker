import SwiftUI
import WidgetKit
import ActivityKit

struct Entry: TimelineEntry {
    let date: Date
    let flight: Flight?
}
struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date:.now,flight:nil) }
    func getSnapshot(in context: Context,completion: @escaping (Entry)->Void) {
        completion(placeholder(in:context))
    }
    func getTimeline(in context: Context,completion: @escaping (Timeline<Entry>)->Void) {
        Task {
            let item=await Flight.fetch()
            let now=Date.now
            var entries=[Entry(date:now,flight:item)]
            if let expiry=item?.expiry,let target=item?.launch {
                entries.append(Entry(date:min(expiry,target),flight:nil))
            }
            completion(Timeline(entries:entries,policy:.after(now.addingTimeInterval(300))))
        }
    }
}
struct NextFlight: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind:"StarshipNext",provider:Provider()) { entry in
            VStack(alignment:.leading) {
                Text("STARSHIP").font(.caption.bold())
                if let target=entry.flight?.launch, let id=entry.flight?.flight {
                    Text("Flight \(id)")
                    Counter(target:target)
                } else {Text("Sin T−0 vigente")}
            }.containerBackground(for:.widget) { Color.black }
            .foregroundStyle(.white)
        }.configurationDisplayName("Próximo vuelo").supportedFamilies([.systemSmall,.systemMedium,.accessoryRectangular])
    }
}
struct CountdownActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for:Launch.self) { context in
            VStack {
                Text("Starship · Flight \(context.attributes.flight)")
                if context.isStale {Text("Actualizar en la app")} else {Counter(target:context.state.target)}
            }.padding().activityBackgroundTint(.black).foregroundStyle(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Text("F\(context.attributes.flight)") }
                DynamicIslandExpandedRegion(.bottom) {
                    if context.isStale {Text("Actualizar")} else {Counter(target:context.state.target)}
                }
            } compactLeading: {Text("F\(context.attributes.flight)")}
              compactTrailing: {
                if context.isStale { Text("—") } else {Counter(target:context.state.target).frame(width:64)}
              } minimal: {Text("F\(context.attributes.flight)")}
        }
    }
}
@main struct TrackerWidgets: WidgetBundle {
    var body: some Widget { NextFlight(); CountdownActivity() }
}
