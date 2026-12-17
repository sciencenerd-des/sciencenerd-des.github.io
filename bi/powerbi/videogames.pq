// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "videogames.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"platform", type text}, {"release_id", type text}, {"releases", type number}, {"units", type number}, {"platform_flag", type number}, {"publisher_flag", type number}, {"dated_flag", type number}, {"leader_units", type number}}, "en-US")
in
    Typed
